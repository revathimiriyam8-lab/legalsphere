import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import type {
  ActivityRecord,
  CaseRecord,
  CaseStatus,
  ClientRecord,
  DocumentCategory,
  DocumentRecord,
  FirmSettings,
  HearingRecord,
  InvoiceLineItem,
  InvoiceRecord,
  InvoiceStatus,
  PriorityLevel,
  TaskRecord,
  TaskStatus,
  TimeEntryRecord,
  UserRecord,
  UserRole,
} from './types.ts';
import {
  asPositiveNumber,
  asTrimmedString,
  createId,
  isValidIsoDate,
  readJsonFile,
  recordActivity,
  resolveSafeUploadPath,
  sanitizeOriginalFileName,
  toCsv,
  UPLOAD_DIR,
  writeJsonFile,
} from './storage.ts';
import {
  type AuthenticatedRequest,
  createSession,
  hashPassword,
  requireAuth,
  requireRoles,
  revokeSession,
  toPublicUser,
  verifyPassword,
} from './auth.ts';
import {
  calculateInvoiceTotals,
  computeDashboardSummary,
  nextCaseNumber,
  nextInvoiceNumber,
} from './services.ts';
import { getSettings } from './seed.ts';

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.csv',
  '.rtf',
  '.png',
  '.jpg',
  '.jpeg',
  '.xlsx',
]);

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/rtf',
  'text/plain',
  'text/csv',
  'text/rtf',
  'image/png',
  'image/jpeg',
  'application/octet-stream',
];

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
    cb(null, `doc_${crypto.randomBytes(8).toString('hex')}${safeExt}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error(`Unsupported file type (${ext || 'unknown'}). Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`));
      return;
    }
    const mimeOk = ALLOWED_MIME_PREFIXES.some((prefix) => (file.mimetype || '').startsWith(prefix));
    if (!mimeOk) {
      cb(new Error('Invalid file MIME type.'));
      return;
    }
    cb(null, true);
  },
});

const VALID_ROLES: UserRole[] = ['Administrator', 'Lawyer', 'Paralegal', 'Office Staff'];
const VALID_PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];
const VALID_CASE_STATUSES: CaseStatus[] = ['Open', 'Discovery', 'In Court', 'On Hold', 'Closed'];
const VALID_DOC_CATEGORIES: DocumentCategory[] = [
  'Contracts',
  'Evidence',
  'Correspondence',
  'Pleadings',
  'Other',
];
const VALID_TASK_STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Completed', 'Cancelled'];
const VALID_INVOICE_STATUSES: InvoiceStatus[] = ['Draft', 'Issued', 'Paid', 'Overdue', 'Cancelled'];

const DEMO_ACCOUNT_BY_ROLE: Record<UserRole, string> = {
  Administrator: 'usr_admin',
  Lawyer: 'usr_lawyer1',
  Paralegal: 'usr_paralegal',
  'Office Staff': 'usr_staff',
};

export function createApiRouter(): express.Router {
  const router = express.Router();

  // ---------------- Public Firm Info ----------------
  router.get('/public/info', (_req, res) => {
    const s = getSettings();
    res.json({
      firmName: s.firmName,
      tagline: s.tagline,
      practiceAreas: s.practiceAreas,
      disclaimer: s.disclaimer,
    });
  });

  // ---------------- Auth Routes ----------------
  router.post('/auth/register', (req, res) => {
    const name = asTrimmedString(req.body?.name, 100);
    const email = asTrimmedString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole = asTrimmedString(req.body?.role, 40) as UserRole;
    const title = asTrimmedString(req.body?.title, 100);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    // Prevent self-registration privilege escalation: Administrator role can only be granted by an existing Admin.
    const allowedSelfRoles: UserRole[] = ['Lawyer', 'Paralegal', 'Office Staff'];
    const role: UserRole = allowedSelfRoles.includes(requestedRole) ? requestedRole : 'Office Staff';

    const users = readJsonFile<UserRecord[]>('users.json', []);
    if (users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const settings = getSettings();
    const newUser: UserRecord = {
      id: createId('usr'),
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      title: title || role,
      practiceAreas: settings.practiceAreas.slice(0, 1),
      hourlyRate: settings.roleRates[role] || settings.defaultHourlyRate,
      phone: '',
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    users.push(newUser);
    writeJsonFile('users.json', users);

    recordActivity(newUser.name, newUser.role, 'Registered account', 'User', newUser.id, newUser.email);
    const token = createSession(newUser.id);
    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  router.post('/auth/login', (req, res) => {
    const email = asTrimmedString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const users = readJsonFile<UserRecord[]>('users.json', []);
    const user = users.find((u) => u.email.toLowerCase() === email && u.active);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSession(user.id);
    res.json({ token, user: toPublicUser(user) });
  });

  router.post('/auth/demo-login', (req, res) => {
    const role = asTrimmedString(req.body?.role, 40) as UserRole;
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid demonstration role.' });
      return;
    }
    const targetId = DEMO_ACCOUNT_BY_ROLE[role];
    const users = readJsonFile<UserRecord[]>('users.json', []);
    const user = users.find((u) => u.id === targetId && u.active);
    if (!user) {
      res.status(404).json({ error: 'Demonstration account is unavailable.' });
      return;
    }
    const token = createSession(user.id);
    res.json({ token, user: toPublicUser(user) });
  });

  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) revokeSession(req.authToken);
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // ---------------- All routes below require authentication ----------------
  router.use(requireAuth);

  // ---------------- Dashboard ----------------
  router.get('/dashboard', (_req, res) => {
    const summary = computeDashboardSummary();
    const activities = readJsonFile<ActivityRecord[]>('activities.json', []);
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const settings = getSettings();
    res.json({
      ...summary,
      recentActivities: activities.slice(0, 10),
      caseLookup: cases.map((c) => ({ id: c.id, caseNumber: c.caseNumber, title: c.title })),
      clientLookup: clients.map((cl) => ({ id: cl.id, name: cl.name })),
      currency: settings.currency,
      disclaimer: settings.disclaimer,
    });
  });

  // ---------------- Clients ----------------
  router.get('/clients', (_req, res) => {
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    const enriched = clients.map((cl) => ({
      ...cl,
      caseCount: cases.filter((c) => c.clientId === cl.id).length,
      associatedCases: cases
        .filter((c) => c.clientId === cl.id)
        .map((c) => ({ id: c.id, caseNumber: c.caseNumber, title: c.title, status: c.status })),
    }));
    res.json(enriched);
  });

  router.post('/clients', (req: AuthenticatedRequest, res) => {
    const name = asTrimmedString(req.body?.name, 140);
    const email = asTrimmedString(req.body?.email, 160);
    if (name.length < 2) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Client email format is invalid.' });
      return;
    }
    const clientType = req.body?.clientType === 'Organization' ? 'Organization' : 'Individual';
    const preferred = ['Email', 'Phone', 'Mail', 'In-Person'].includes(req.body?.preferredContact)
      ? req.body.preferredContact
      : 'Email';
    const status = ['Active', 'Prospective', 'Archived'].includes(req.body?.status)
      ? req.body.status
      : 'Active';

    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const client: ClientRecord = {
      id: createId('cli'),
      name,
      clientType,
      contactPerson: asTrimmedString(req.body?.contactPerson, 120) || name,
      email,
      phone: asTrimmedString(req.body?.phone, 40),
      address: asTrimmedString(req.body?.address, 260),
      preferredContact: preferred,
      status,
      notes: asTrimmedString(req.body?.notes, 2000),
      interactions: [],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    clients.unshift(client);
    writeJsonFile('clients.json', clients);
    recordActivity(req.authUser!.name, req.authUser!.role, 'Created client', 'Client', client.id, client.name);
    res.status(201).json(client);
  });

  router.put('/clients/:id', (req: AuthenticatedRequest, res) => {
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const idx = clients.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const existing = clients[idx];
    const name = asTrimmedString(req.body?.name ?? existing.name, 140);
    if (name.length < 2) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    const email = asTrimmedString(req.body?.email ?? existing.email, 160);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Client email format is invalid.' });
      return;
    }
    const updated: ClientRecord = {
      ...existing,
      name,
      clientType: req.body?.clientType === 'Organization' ? 'Organization' : req.body?.clientType === 'Individual' ? 'Individual' : existing.clientType,
      contactPerson: asTrimmedString(req.body?.contactPerson ?? existing.contactPerson, 120) || name,
      email,
      phone: asTrimmedString(req.body?.phone ?? existing.phone, 40),
      address: asTrimmedString(req.body?.address ?? existing.address, 260),
      preferredContact: ['Email', 'Phone', 'Mail', 'In-Person'].includes(req.body?.preferredContact)
        ? req.body.preferredContact
        : existing.preferredContact,
      status: ['Active', 'Prospective', 'Archived'].includes(req.body?.status)
        ? req.body.status
        : existing.status,
      notes: asTrimmedString(req.body?.notes ?? existing.notes, 2000),
    };
    clients[idx] = updated;
    writeJsonFile('clients.json', clients);
    recordActivity(req.authUser!.name, req.authUser!.role, 'Updated client', 'Client', updated.id, updated.name);
    res.json(updated);
  });

  router.post('/clients/:id/interactions', (req: AuthenticatedRequest, res) => {
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const idx = clients.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const summary = asTrimmedString(req.body?.summary, 1000);
    if (!summary) {
      res.status(400).json({ error: 'Interaction summary is required.' });
      return;
    }
    const type = ['Call', 'Email', 'Meeting', 'Letter', 'Note'].includes(req.body?.type)
      ? req.body.type
      : 'Note';
    const interaction = {
      id: createId('int'),
      date: isValidIsoDate(req.body?.date) ? req.body.date : new Date().toISOString().slice(0, 10),
      type,
      summary,
      authorId: req.authUser!.id,
      authorName: req.authUser!.name,
    };
    clients[idx].interactions.unshift(interaction);
    writeJsonFile('clients.json', clients);
    recordActivity(
      req.authUser!.name,
      req.authUser!.role,
      `Logged ${type.toLowerCase()} interaction`,
      'Client',
      clients[idx].id,
      clients[idx].name
    );
    res.status(201).json(interaction);
  });

  router.delete(
    '/clients/:id',
    requireRoles(['Administrator', 'Lawyer']),
    (req: AuthenticatedRequest, res) => {
      const clients = readJsonFile<ClientRecord[]>('clients.json', []);
      const target = clients.find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }
      const cases = readJsonFile<CaseRecord[]>('cases.json', []);
      if (cases.some((c) => c.clientId === target.id)) {
        res.status(409).json({
          error: 'Cannot delete a client with associated cases. Archive the client instead.',
        });
        return;
      }
      writeJsonFile(
        'clients.json',
        clients.filter((c) => c.id !== target.id)
      );
      recordActivity(req.authUser!.name, req.authUser!.role, 'Deleted client', 'Client', target.id, target.name);
      res.json({ ok: true });
    }
  );

  // ---------------- Cases ----------------
  router.get('/cases', (_req, res) => {
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    res.json(cases);
  });

  router.post(
    '/cases',
    requireRoles(['Administrator', 'Lawyer', 'Paralegal']),
    (req: AuthenticatedRequest, res) => {
      const title = asTrimmedString(req.body?.title, 180);
      const clientId = asTrimmedString(req.body?.clientId, 60);
      if (title.length < 3 || !clientId) {
        res.status(400).json({ error: 'Case title and associated client are required.' });
        return;
      }
      const clients = readJsonFile<ClientRecord[]>('clients.json', []);
      if (!clients.some((c) => c.id === clientId)) {
        res.status(400).json({ error: 'Selected client does not exist.' });
        return;
      }
