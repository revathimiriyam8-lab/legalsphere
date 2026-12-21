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

      const priority: PriorityLevel = VALID_PRIORITIES.includes(req.body?.priority)
        ? req.body.priority
        : 'Medium';
      const status: CaseStatus = VALID_CASE_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'Open';
      const customNumber = asTrimmedString(req.body?.caseNumber, 40);
      const caseNumber = customNumber || nextCaseNumber();
      const leadLawyerId = asTrimmedString(req.body?.leadLawyerId, 60) || req.authUser!.id;
      const teamIds = Array.isArray(req.body?.teamIds)
        ? Array.from(new Set([leadLawyerId, ...req.body.teamIds.filter((id: unknown) => typeof id === 'string')]))
        : [leadLawyerId];

      const today = new Date().toISOString().slice(0, 10);
      const newCase: CaseRecord = {
        id: createId('cas'),
        caseNumber,
        title,
        description: asTrimmedString(req.body?.description, 2500),
        clientId,
        practiceArea: asTrimmedString(req.body?.practiceArea, 80) || 'Corporate Law',
        leadLawyerId,
        teamIds,
        openingDate: isValidIsoDate(req.body?.openingDate) ? req.body.openingDate : today,
        priority,
        status,
        opposingParty: asTrimmedString(req.body?.opposingParty, 160) || 'Not Applicable',
        opposingCounsel: asTrimmedString(req.body?.opposingCounsel, 160) || 'Not Applicable',
        courtVenue: asTrimmedString(req.body?.courtVenue, 160),
        timeline: [
          {
            id: createId('tl'),
            date: today,
            title: 'Matter opened',
            description: `File ${caseNumber} opened by ${req.authUser!.name}.`,
            actorName: req.authUser!.name,
            category: 'Status',
          },
        ],
        createdAt: today,
      };

      const cases = readJsonFile<CaseRecord[]>('cases.json', []);
      cases.unshift(newCase);
      writeJsonFile('cases.json', cases);
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Opened case',
        'Case',
        newCase.id,
        `${newCase.caseNumber} · ${newCase.title}`
      );
      res.status(201).json(newCase);
    }
  );

  router.put(
    '/cases/:id',
    requireRoles(['Administrator', 'Lawyer', 'Paralegal']),
    (req: AuthenticatedRequest, res) => {
      const cases = readJsonFile<CaseRecord[]>('cases.json', []);
      const idx = cases.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Case not found.' });
        return;
      }
      const existing = cases[idx];
      const title = asTrimmedString(req.body?.title ?? existing.title, 180);
      if (title.length < 3) {
        res.status(400).json({ error: 'Case title is required.' });
        return;
      }
      const nextStatus: CaseStatus = VALID_CASE_STATUSES.includes(req.body?.status)
        ? req.body.status
        : existing.status;
      const nextPriority: PriorityLevel = VALID_PRIORITIES.includes(req.body?.priority)
        ? req.body.priority
        : existing.priority;
      const leadLawyerId = asTrimmedString(req.body?.leadLawyerId ?? existing.leadLawyerId, 60);
      const teamIds = Array.isArray(req.body?.teamIds)
        ? Array.from(new Set([leadLawyerId, ...req.body.teamIds.filter((id: unknown) => typeof id === 'string')]))
        : existing.teamIds;

      const timeline = [...existing.timeline];
      if (nextStatus !== existing.status) {
        timeline.unshift({
          id: createId('tl'),
          date: new Date().toISOString().slice(0, 10),
          title: `Status changed to ${nextStatus}`,
          description: `Updated from ${existing.status} to ${nextStatus}.`,
          actorName: req.authUser!.name,
          category: 'Status',
        });
      }

      const updated: CaseRecord = {
        ...existing,
        title,
        description: asTrimmedString(req.body?.description ?? existing.description, 2500),
        clientId: asTrimmedString(req.body?.clientId ?? existing.clientId, 60),
        practiceArea: asTrimmedString(req.body?.practiceArea ?? existing.practiceArea, 80),
        leadLawyerId,
        teamIds,
        openingDate: isValidIsoDate(req.body?.openingDate) ? req.body.openingDate : existing.openingDate,
        priority: nextPriority,
        status: nextStatus,
        opposingParty: asTrimmedString(req.body?.opposingParty ?? existing.opposingParty, 160),
        opposingCounsel: asTrimmedString(req.body?.opposingCounsel ?? existing.opposingCounsel, 160),
        courtVenue: asTrimmedString(req.body?.courtVenue ?? existing.courtVenue, 160),
        timeline,
      };
      cases[idx] = updated;
      writeJsonFile('cases.json', cases);
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Updated case',
        'Case',
        updated.id,
        `${updated.caseNumber} · ${updated.title}`
      );
      res.json(updated);
    }
  );

  router.post('/cases/:id/timeline', (req: AuthenticatedRequest, res) => {
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    const idx = cases.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }
    const title = asTrimmedString(req.body?.title, 140);
    if (!title) {
      res.status(400).json({ error: 'Timeline entry title is required.' });
      return;
    }
    const category = ['Status', 'Document', 'Hearing', 'Task', 'Billing', 'Note'].includes(req.body?.category)
      ? req.body.category
      : 'Note';
    const event = {
      id: createId('tl'),
      date: new Date().toISOString().slice(0, 10),
      title,
      description: asTrimmedString(req.body?.description, 1000),
      actorName: req.authUser!.name,
      category,
    };
    cases[idx].timeline.unshift(event);
    writeJsonFile('cases.json', cases);
    res.status(201).json(event);
  });

  router.delete(
    '/cases/:id',
    requireRoles(['Administrator', 'Lawyer']),
    (req: AuthenticatedRequest, res) => {
      const cases = readJsonFile<CaseRecord[]>('cases.json', []);
      const target = cases.find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Case not found.' });
        return;
      }
      writeJsonFile(
        'cases.json',
        cases.filter((c) => c.id !== target.id)
      );
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Deleted case',
        'Case',
        target.id,
        `${target.caseNumber} · ${target.title}`
      );
      res.json({ ok: true });
    }
  );

  // ---------------- Documents & Local Storage ----------------
  router.get('/documents', (_req, res) => {
    const documents = readJsonFile<DocumentRecord[]>('documents.json', []);
    res.json(documents);
  });

  router.post(
    '/documents',
    (req: AuthenticatedRequest, res, next) => {
      uploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'File upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a document file to upload.' });
        return;
      }
      const title = asTrimmedString(req.body?.title, 160);
      const caseId = asTrimmedString(req.body?.caseId, 60);
      if (!title || !caseId) {
        try {
          fs.unlinkSync(resolveSafeUploadPath(file.filename));
        } catch {
          // ignore cleanup failure
        }
        res.status(400).json({ error: 'Document title and associated case are required.' });
        return;
      }

      const category: DocumentCategory = VALID_DOC_CATEGORIES.includes(req.body?.category)
        ? req.body.category
        : 'Other';
      const today = new Date().toISOString().slice(0, 10);
      const docDate = isValidIsoDate(req.body?.documentDate) ? req.body.documentDate : today;
      const safeOriginal = sanitizeOriginalFileName(file.originalname);

      const newDoc: DocumentRecord = {
        id: createId('doc'),
        title,
        category,
        documentDate: docDate,
        caseId,
        description: asTrimmedString(req.body?.description, 1500),
        currentVersion: 1,
        versions: [
          {
            version: 1,
            storedFileName: file.filename,
            originalFileName: safeOriginal,
            mimeType: file.mimetype || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedBy: req.authUser!.name,
            uploadedAt: today,
            notes: asTrimmedString(req.body?.notes, 500) || 'Initial version uploaded.',
          },
        ],
        createdAt: today,
        updatedAt: today,
      };

      const docs = readJsonFile<DocumentRecord[]>('documents.json', []);
      docs.unshift(newDoc);
      writeJsonFile('documents.json', docs);

      // Append to case timeline
      const cases = readJsonFile<CaseRecord[]>('cases.json', []);
      const cIdx = cases.findIndex((c) => c.id === caseId);
      if (cIdx !== -1) {
        cases[cIdx].timeline.unshift({
          id: createId('tl'),
          date: today,
          title: `Document uploaded: ${title}`,
          description: `Category: ${category} · Version 1`,
          actorName: req.authUser!.name,
          category: 'Document',
        });
        writeJsonFile('cases.json', cases);
      }

      recordActivity(req.authUser!.name, req.authUser!.role, 'Uploaded document', 'Document', newDoc.id, newDoc.title);
      res.status(201).json(newDoc);
    }
  );

  router.post(
    '/documents/:id/versions',
    (req: AuthenticatedRequest, res, next) => {
      uploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'Version upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a file for the new version.' });
        return;
      }
      const docs = readJsonFile<DocumentRecord[]>('documents.json', []);
      const idx = docs.findIndex((d) => d.id === req.params.id);
      if (idx === -1) {
        try {
          fs.unlinkSync(resolveSafeUploadPath(file.filename));
        } catch {
          // ignore
        }
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      const doc = docs[idx];
      const nextVersion = doc.currentVersion + 1;
      const today = new Date().toISOString().slice(0, 10);
      const safeOriginal = sanitizeOriginalFileName(file.originalname);

      doc.versions.push({
        version: nextVersion,
        storedFileName: file.filename,
        originalFileName: safeOriginal,
        mimeType: file.mimetype || 'application/octet-stream',
        sizeBytes: file.size,
        uploadedBy: req.authUser!.name,
        uploadedAt: today,
        notes: asTrimmedString(req.body?.notes, 500) || `Version ${nextVersion} uploaded.`,
      });
      doc.currentVersion = nextVersion;
      doc.updatedAt = today;
      docs[idx] = doc;
      writeJsonFile('documents.json', docs);

      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        `Uploaded document v${nextVersion}`,
        'Document',
        doc.id,
        doc.title
      );
      res.status(201).json(doc);
    }
  );

  router.get('/documents/:id/download', (req, res) => {
    const docs = readJsonFile<DocumentRecord[]>('documents.json', []);
    const doc = docs.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const requestedVersion = Number(req.query.version) || doc.currentVersion;
    const versionRec =
      doc.versions.find((v) => v.version === requestedVersion) ||
      doc.versions[doc.versions.length - 1];
    if (!versionRec) {
      res.status(404).json({ error: 'Document version file not found.' });
      return;
    }

    try {
      const targetPath = resolveSafeUploadPath(versionRec.storedFileName);
      if (!fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Stored file missing on server.' });
        return;
      }
      res.download(targetPath, sanitizeOriginalFileName(versionRec.originalFileName));
    } catch {
      res.status(400).json({ error: 'Invalid document path.' });
    }
  });

  router.delete(
    '/documents/:id',
    requireRoles(['Administrator', 'Lawyer', 'Paralegal']),
    (req: AuthenticatedRequest, res) => {
      const docs = readJsonFile<DocumentRecord[]>('documents.json', []);
      const target = docs.find((d) => d.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      for (const v of target.versions) {
        try {
          const p = resolveSafeUploadPath(v.storedFileName);
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {
          // ignore invalid paths during cleanup
        }
      }
      writeJsonFile(
        'documents.json',
        docs.filter((d) => d.id !== target.id)
      );
      recordActivity(req.authUser!.name, req.authUser!.role, 'Deleted document', 'Document', target.id, target.title);
      res.json({ ok: true });
    }
  );

  // ---------------- Hearings ----------------
  router.get('/hearings', (_req, res) => {
    const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
    res.json(
      hearings.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    );
  });

  router.post('/hearings', (req: AuthenticatedRequest, res) => {
    const title = asTrimmedString(req.body?.title, 160);
    const caseId = asTrimmedString(req.body?.caseId, 60);
    const date = req.body?.date;
    if (!title || !caseId || !isValidIsoDate(date)) {
      res.status(400).json({ error: 'Hearing title, case, and valid date are required.' });
      return;
    }
    const status = ['Scheduled', 'Completed', 'Adjourned', 'Cancelled'].includes(req.body?.status)
      ? req.body.status
      : 'Scheduled';
    const hearing: HearingRecord = {
      id: createId('hrg'),
      caseId,
      title,
      hearingType: asTrimmedString(req.body?.hearingType, 80) || 'Status Conference',
      courtVenue: asTrimmedString(req.body?.courtVenue, 160),
      courtroom: asTrimmedString(req.body?.courtroom, 80),
      judge: asTrimmedString(req.body?.judge, 120),
      date,
      time: asTrimmedString(req.body?.time, 16) || '09:30',
      preparationNotes: asTrimmedString(req.body?.preparationNotes, 2000),
      status,
      createdBy: req.authUser!.name,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
    hearings.push(hearing);
    writeJsonFile('hearings.json', hearings);
    recordActivity(req.authUser!.name, req.authUser!.role, 'Scheduled hearing', 'Hearing', hearing.id, `${hearing.title} · ${hearing.date}`);
    res.status(201).json(hearing);
  });

  router.put('/hearings/:id', (req: AuthenticatedRequest, res) => {
    const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
    const idx = hearings.findIndex((h) => h.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Hearing not found.' });
      return;
    }
    const existing = hearings[idx];
    const updated: HearingRecord = {
      ...existing,
      caseId: asTrimmedString(req.body?.caseId ?? existing.caseId, 60),
      title: asTrimmedString(req.body?.title ?? existing.title, 160),
      hearingType: asTrimmedString(req.body?.hearingType ?? existing.hearingType, 80),
      courtVenue: asTrimmedString(req.body?.courtVenue ?? existing.courtVenue, 160),
      courtroom: asTrimmedString(req.body?.courtroom ?? existing.courtroom, 80),
      judge: asTrimmedString(req.body?.judge ?? existing.judge, 120),
      date: isValidIsoDate(req.body?.date) ? req.body.date : existing.date,
      time: asTrimmedString(req.body?.time ?? existing.time, 16),
      preparationNotes: asTrimmedString(req.body?.preparationNotes ?? existing.preparationNotes, 2000),
      status: ['Scheduled', 'Completed', 'Adjourned', 'Cancelled'].includes(req.body?.status)
        ? req.body.status
        : existing.status,
    };
    hearings[idx] = updated;
    writeJsonFile('hearings.json', hearings);
    recordActivity(req.authUser!.name, req.authUser!.role, 'Updated hearing', 'Hearing', updated.id, updated.title);
    res.json(updated);
  });

  router.delete(
    '/hearings/:id',
    requireRoles(['Administrator', 'Lawyer', 'Paralegal']),
    (req: AuthenticatedRequest, res) => {
      const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
      const target = hearings.find((h) => h.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Hearing not found.' });
        return;
      }
      writeJsonFile(
        'hearings.json',
        hearings.filter((h) => h.id !== target.id)
      );
      recordActivity(req.authUser!.name, req.authUser!.role, 'Removed hearing', 'Hearing', target.id, target.title);
      res.json({ ok: true });
    }
  );

  // ---------------- Tasks ----------------
  router.get('/tasks', (_req, res) => {
    const tasks = readJsonFile<TaskRecord[]>('tasks.json', []);
    res.json(tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
  });

  router.post('/tasks', (req: AuthenticatedRequest, res) => {
    const title = asTrimmedString(req.body?.title, 180);
    if (!title || !isValidIsoDate(req.body?.dueDate)) {
      res.status(400).json({ error: 'Task title and valid due date are required.' });
      return;
    }
    const status: TaskStatus = VALID_TASK_STATUSES.includes(req.body?.status)
      ? req.body.status
      : 'Pending';
    const priority: PriorityLevel = VALID_PRIORITIES.includes(req.body?.priority)
      ? req.body.priority
      : 'Medium';
    const task: TaskRecord = {
      id: createId('tsk'),
      title,
      description: asTrimmedString(req.body?.description, 1500),
      caseId: asTrimmedString(req.body?.caseId, 60) || undefined,
      clientId: asTrimmedString(req.body?.clientId, 60) || undefined,
      assigneeId: asTrimmedString(req.body?.assigneeId, 60) || req.authUser!.id,
      priority,
      dueDate: req.body.dueDate,
      status,
      completedAt: status === 'Completed' ? new Date().toISOString().slice(0, 10) : undefined,
      completedBy: status === 'Completed' ? req.authUser!.name : undefined,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const tasks = readJsonFile<TaskRecord[]>('tasks.json', []);
    tasks.push(task);
    writeJsonFile('tasks.json', tasks);
    recordActivity(req.authUser!.name, req.authUser!.role, 'Created task', 'Task', task.id, task.title);
    res.status(201).json(task);
  });

  router.put('/tasks/:id', (req: AuthenticatedRequest, res) => {
    const tasks = readJsonFile<TaskRecord[]>('tasks.json', []);
    const idx = tasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const existing = tasks[idx];
    const nextStatus: TaskStatus = VALID_TASK_STATUSES.includes(req.body?.status)
      ? req.body.status
      : existing.status;
    const isJustCompleted = nextStatus === 'Completed' && existing.status !== 'Completed';
    const isReopened = nextStatus !== 'Completed' && existing.status === 'Completed';

    const updated: TaskRecord = {
      ...existing,
      title: asTrimmedString(req.body?.title ?? existing.title, 180),
      description: asTrimmedString(req.body?.description ?? existing.description, 1500),
      caseId: req.body?.caseId !== undefined ? asTrimmedString(req.body.caseId, 60) || undefined : existing.caseId,
      clientId: req.body?.clientId !== undefined ? asTrimmedString(req.body.clientId, 60) || undefined : existing.clientId,
      assigneeId: asTrimmedString(req.body?.assigneeId ?? existing.assigneeId, 60),
      priority: VALID_PRIORITIES.includes(req.body?.priority) ? req.body.priority : existing.priority,
      dueDate: isValidIsoDate(req.body?.dueDate) ? req.body.dueDate : existing.dueDate,
      status: nextStatus,
      completedAt: isJustCompleted
        ? new Date().toISOString().slice(0, 10)
        : isReopened
        ? undefined
        : existing.completedAt,
      completedBy: isJustCompleted
        ? req.authUser!.name
        : isReopened
        ? undefined
        : existing.completedBy,
    };
    tasks[idx] = updated;
    writeJsonFile('tasks.json', tasks);
    recordActivity(
      req.authUser!.name,
      req.authUser!.role,
      isJustCompleted ? 'Completed task' : 'Updated task',
      'Task',
      updated.id,
      updated.title
    );
    res.json(updated);
  });

  router.delete('/tasks/:id', (req: AuthenticatedRequest, res) => {
    const tasks = readJsonFile<TaskRecord[]>('tasks.json', []);
    const target = tasks.find((t) => t.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    writeJsonFile(
      'tasks.json',
      tasks.filter((t) => t.id !== target.id)
    );
    recordActivity(req.authUser!.name, req.authUser!.role, 'Deleted task', 'Task', target.id, target.title);
    res.json({ ok: true });
  });

  // ---------------- Time Tracking ----------------
  router.get('/time-entries', (_req, res) => {
    const entries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
    res.json(entries.sort((a, b) => b.date.localeCompare(a.date)));
  });

  router.post('/time-entries', (req: AuthenticatedRequest, res) => {
    const caseId = asTrimmedString(req.body?.caseId, 60);
    const activity = asTrimmedString(req.body?.activity, 120);
    const durationMinutes = Math.round(asPositiveNumber(req.body?.durationMinutes, 0));
    if (!caseId || !activity || durationMinutes <= 0 || durationMinutes > 1440) {
      res.status(400).json({ error: 'Case, activity, and duration (1–1440 minutes) are required.' });
      return;
    }
    const users = readJsonFile<UserRecord[]>('users.json', []);
    const settings = getSettings();
    const userId = asTrimmedString(req.body?.userId, 60) || req.authUser!.id;
    const targetUser = users.find((u) => u.id === userId);
    const defaultRate = targetUser?.hourlyRate || settings.defaultHourlyRate;
    const hourlyRate = asPositiveNumber(req.body?.hourlyRate, defaultRate) || defaultRate;

    const entry: TimeEntryRecord = {
      id: createId('tm'),
      caseId,
      userId,
      date: isValidIsoDate(req.body?.date) ? req.body.date : new Date().toISOString().slice(0, 10),
      durationMinutes,
      activity,
      description: asTrimmedString(req.body?.description, 1000),
      billable: Boolean(req.body?.billable),
      hourlyRate,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const entries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
    entries.unshift(entry);
    writeJsonFile('time_entries.json', entries);
    recordActivity(
      req.authUser!.name,
      req.authUser!.role,
      'Logged time entry',
      'Time',
      entry.id,
      `${(entry.durationMinutes / 60).toFixed(2)} hrs · ${entry.activity}`
    );
    res.status(201).json(entry);
  });

  router.put('/time-entries/:id', (req: AuthenticatedRequest, res) => {
    const entries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
    const idx = entries.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Time entry not found.' });
      return;
    }
    const existing = entries[idx];
    const durationMinutes =
      req.body?.durationMinutes !== undefined
        ? Math.round(asPositiveNumber(req.body.durationMinutes, existing.durationMinutes))
        : existing.durationMinutes;
    const updated: TimeEntryRecord = {
      ...existing,
      caseId: asTrimmedString(req.body?.caseId ?? existing.caseId, 60),
      userId: asTrimmedString(req.body?.userId ?? existing.userId, 60),
      date: isValidIsoDate(req.body?.date) ? req.body.date : existing.date,
      durationMinutes: Math.min(Math.max(1, durationMinutes), 1440),
      activity: asTrimmedString(req.body?.activity ?? existing.activity, 120),
      description: asTrimmedString(req.body?.description ?? existing.description, 1000),
      billable: req.body?.billable !== undefined ? Boolean(req.body.billable) : existing.billable,
      hourlyRate: asPositiveNumber(req.body?.hourlyRate ?? existing.hourlyRate, existing.hourlyRate),
    };
    entries[idx] = updated;
    writeJsonFile('time_entries.json', entries);
    res.json(updated);
  });

  router.delete('/time-entries/:id', (req: AuthenticatedRequest, res) => {
    const entries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
    const target = entries.find((e) => e.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Time entry not found.' });
      return;
    }
    writeJsonFile(
      'time_entries.json',
      entries.filter((e) => e.id !== target.id)
    );
    res.json({ ok: true });
  });

  // ---------------- Billing & Invoices ----------------
  router.get('/invoices', (_req, res) => {
    const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
    res.json(invoices.sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
  });

  router.post(
    '/invoices',
    requireRoles(['Administrator', 'Lawyer', 'Office Staff']),
    (req: AuthenticatedRequest, res) => {
      const clientId = asTrimmedString(req.body?.clientId, 60);
      if (!clientId) {
        res.status(400).json({ error: 'Client selection is required.' });
        return;
      }
      const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
      const lineItems: InvoiceLineItem[] = rawItems
        .map((item: Record<string, unknown>) => {
          const quantity = asPositiveNumber(item.quantity, 0);
          const rate = asPositiveNumber(item.rate, 0);
          const kind = ['Service', 'Time', 'Fixed Fee', 'Expense'].includes(String(item.kind))
            ? (item.kind as InvoiceLineItem['kind'])
            : 'Service';
          return {
            id: createId('li'),
            description: asTrimmedString(item.description, 240) || 'Legal administrative service',
            kind,
            quantity,
            rate,
            amount: Number((quantity * rate).toFixed(2)),
            timeEntryId: typeof item.timeEntryId === 'string' ? item.timeEntryId : undefined,
          };
        })
        .filter((item: InvoiceLineItem) => item.quantity > 0 && item.rate >= 0);

      if (lineItems.length === 0) {
        res.status(400).json({ error: 'Add at least one valid line item.' });
        return;
      }

      const settings = getSettings();
      const discount = asPositiveNumber(req.body?.discount, 0);
      const taxRate =
        req.body?.taxRate !== undefined
          ? asPositiveNumber(req.body.taxRate, settings.defaultTaxRate)
          : settings.defaultTaxRate;
      const { subtotal, taxAmount, total } = calculateInvoiceTotals(lineItems, discount, taxRate);

      const issueDate = isValidIsoDate(req.body?.issueDate)
        ? req.body.issueDate
        : new Date().toISOString().slice(0, 10);
      const defaultDue = new Date(
        Date.now() + 1000 * 60 * 60 * 24 * (settings.paymentTermsDays || 30)
      )
        .toISOString()
        .slice(0, 10);
      const dueDate = isValidIsoDate(req.body?.dueDate) ? req.body.dueDate : defaultDue;
      const status: InvoiceStatus = VALID_INVOICE_STATUSES.includes(req.body?.status)
        ? req.body.status
        : 'Draft';

      const invoice: InvoiceRecord = {
        id: createId('inv'),
        invoiceNumber: asTrimmedString(req.body?.invoiceNumber, 40) || nextInvoiceNumber(),
        clientId,
        caseId: asTrimmedString(req.body?.caseId, 60) || undefined,
        issueDate,
        dueDate,
        lineItems,
        discount,
        taxRate,
        subtotal,
        taxAmount,
        total,
        amountPaid: 0,
        status,
        notes: asTrimmedString(req.body?.notes, 1000),
        payments: [],
        createdAt: new Date().toISOString().slice(0, 10),
      };

      const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
      invoices.unshift(invoice);
      writeJsonFile('invoices.json', invoices);

      // Mark referenced time entries as invoiced
      const linkedTimeIds = new Set(
        lineItems.map((i) => i.timeEntryId).filter((v): v is string => Boolean(v))
      );
      if (linkedTimeIds.size > 0) {
        const timeEntries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
        let changed = false;
        for (const te of timeEntries) {
          if (linkedTimeIds.has(te.id)) {
            te.invoicedId = invoice.id;
            changed = true;
          }
        }
        if (changed) writeJsonFile('time_entries.json', timeEntries);
      }

      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Created invoice',
        'Invoice',
        invoice.id,
        `${invoice.invoiceNumber} · $${invoice.total.toFixed(2)}`
      );
      res.status(201).json(invoice);
    }
  );

  router.put(
    '/invoices/:id/status',
    requireRoles(['Administrator', 'Lawyer', 'Office Staff']),
    (req: AuthenticatedRequest, res) => {
      const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
      const idx = invoices.findIndex((i) => i.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const nextStatus: InvoiceStatus = req.body?.status;
      if (!VALID_INVOICE_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid invoice status.' });
        return;
      }
      invoices[idx].status = nextStatus;
      writeJsonFile('invoices.json', invoices);
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        `Marked invoice ${nextStatus}`,
        'Invoice',
        invoices[idx].id,
        invoices[idx].invoiceNumber
      );
      res.json(invoices[idx]);
    }
  );

  router.post(
    '/invoices/:id/payments',
    requireRoles(['Administrator', 'Lawyer', 'Office Staff']),
    (req: AuthenticatedRequest, res) => {
      const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
      const idx = invoices.findIndex((i) => i.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const amount = Number(asPositiveNumber(req.body?.amount, 0).toFixed(2));
      if (amount <= 0) {
        res.status(400).json({ error: 'Payment amount must be greater than zero.' });
        return;
      }
      const method = ['Bank Transfer', 'Check', 'Card', 'Trust Account', 'Cash'].includes(
        req.body?.method
      )
        ? req.body.method
        : 'Bank Transfer';
      const payment = {
        id: createId('pay'),
        date: isValidIsoDate(req.body?.date) ? req.body.date : new Date().toISOString().slice(0, 10),
        amount,
        method,
        reference: asTrimmedString(req.body?.reference, 80),
        recordedBy: req.authUser!.name,
      };
      invoices[idx].payments.push(payment);
      invoices[idx].amountPaid = Number(
        invoices[idx].payments.reduce((s, p) => s + p.amount, 0).toFixed(2)
      );
      if (invoices[idx].amountPaid >= invoices[idx].total - 0.005) {
        invoices[idx].status = 'Paid';
      } else if (invoices[idx].status === 'Draft') {
        invoices[idx].status = 'Issued';
      }
      writeJsonFile('invoices.json', invoices);
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Recorded payment',
        'Invoice',
        invoices[idx].id,
        `${invoices[idx].invoiceNumber} · $${amount.toFixed(2)}`
      );
      res.status(201).json(invoices[idx]);
    }
  );

  router.delete(
    '/invoices/:id',
    requireRoles(['Administrator', 'Lawyer']),
    (req: AuthenticatedRequest, res) => {
      const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
      const target = invoices.find((i) => i.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      writeJsonFile(
        'invoices.json',
        invoices.filter((i) => i.id !== target.id)
      );
      recordActivity(req.authUser!.name, req.authUser!.role, 'Deleted invoice', 'Invoice', target.id, target.invoiceNumber);
      res.json({ ok: true });
    }
  );

  // ---------------- Legal Team ----------------
  router.get('/team', (_req, res) => {
    const users = readJsonFile<UserRecord[]>('users.json', []);
    const summary = computeDashboardSummary();
    const result = users.map((u) => {
      const load = summary.workload.find((w) => w.userId === u.id);
      return {
        ...toPublicUser(u),
        assignedCases: load?.assignedCases ?? 0,
        openTasks: load?.openTasks ?? 0,
        totalHours: load?.totalHours ?? 0,
        billableHours: load?.billableHours ?? 0,
      };
    });
    res.json(result);
  });

  router.put(
    '/team/:id',
    requireRoles(['Administrator']),
    (req: AuthenticatedRequest, res) => {
      const users = readJsonFile<UserRecord[]>('users.json', []);
      const idx = users.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      const existing = users[idx];
      const nextRole: UserRole = VALID_ROLES.includes(req.body?.role) ? req.body.role : existing.role;
      const practiceAreas = Array.isArray(req.body?.practiceAreas)
        ? req.body.practiceAreas.filter((p: unknown) => typeof p === 'string').slice(0, 12)
        : existing.practiceAreas;
      const updated: UserRecord = {
        ...existing,
        role: nextRole,
        title: asTrimmedString(req.body?.title ?? existing.title, 100),
        phone: asTrimmedString(req.body?.phone ?? existing.phone, 40),
        hourlyRate: asPositiveNumber(req.body?.hourlyRate ?? existing.hourlyRate, existing.hourlyRate),
        practiceAreas,
        active: req.body?.active !== undefined ? Boolean(req.body.active) : existing.active,
      };
      users[idx] = updated;
      writeJsonFile('users.json', users);
      recordActivity(
        req.authUser!.name,
        req.authUser!.role,
        'Updated staff profile',
        'User',
        updated.id,
        `${updated.name} · ${updated.role}`
      );
      res.json(toPublicUser(updated));
    }
  );

  // ---------------- Reports & Exports ----------------
  router.get('/reports', (_req, res) => {
    const summary = computeDashboardSummary();
    const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
    const settings = getSettings();

    res.json({
      ...summary,
      hearingsReport: hearings.map((h) => ({
        ...h,
        caseNumber: cases.find((c) => c.id === h.caseId)?.caseNumber || '—',
        caseTitle: cases.find((c) => c.id === h.caseId)?.title || '—',
      })),
      invoicesReport: invoices.map((inv) => ({
        ...inv,
        clientName: clients.find((c) => c.id === inv.clientId)?.name || '—',
        balance: Number(Math.max(0, inv.total - inv.amountPaid).toFixed(2)),
      })),
      currency: settings.currency,
    });
  });

  router.get('/exports/:entity', (req, res) => {
    const entity = req.params.entity;
    const format = req.query.format === 'json' ? 'json' : 'csv';
    const clients = readJsonFile<ClientRecord[]>('clients.json', []);
    const cases = readJsonFile<CaseRecord[]>('cases.json', []);
    const users = readJsonFile<UserRecord[]>('users.json', []);

    let payload: unknown = [];
    let csv = '';
    let filename = `legalsphere_${entity}`;

    if (entity === 'invoices') {
      const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
      payload = invoices;
      csv = toCsv(
        ['Invoice #', 'Client', 'Issue Date', 'Due Date', 'Status', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance'],
        invoices.map((inv) => [
          inv.invoiceNumber,
          clients.find((c) => c.id === inv.clientId)?.name || inv.clientId,
          inv.issueDate,
          inv.dueDate,
          inv.status,
          inv.subtotal.toFixed(2),
          inv.discount.toFixed(2),
          inv.taxAmount.toFixed(2),
          inv.total.toFixed(2),
          inv.amountPaid.toFixed(2),
          Math.max(0, inv.total - inv.amountPaid).toFixed(2),
        ])
      );
    } else if (entity === 'cases') {
      payload = cases;
      csv = toCsv(
        ['Case #', 'Title', 'Client', 'Practice Area', 'Lead Lawyer', 'Priority', 'Status', 'Opening Date', 'Venue'],
        cases.map((c) => [
          c.caseNumber,
          c.title,
          clients.find((cl) => cl.id === c.clientId)?.name || c.clientId,
          c.practiceArea,
          users.find((u) => u.id === c.leadLawyerId)?.name || c.leadLawyerId,
          c.priority,
          c.status,
          c.openingDate,
          c.courtVenue,
        ])
      );
    } else if (entity === 'clients') {
      payload = clients;
      csv = toCsv(
        ['Name', 'Type', 'Contact Person', 'Email', 'Phone', 'Preferred Contact', 'Status', 'Created'],
        clients.map((cl) => [
          cl.name,
          cl.clientType,
          cl.contactPerson,
          cl.email,
          cl.phone,
          cl.preferredContact,
          cl.status,
          cl.createdAt,
        ])
      );
    } else if (entity === 'time-entries') {
      const entries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
      payload = entries;
      csv = toCsv(
        ['Date', 'Case #', 'Staff', 'Activity', 'Duration (hrs)', 'Billable', 'Rate', 'Amount'],
        entries.map((e) => [
          e.date,
          cases.find((c) => c.id === e.caseId)?.caseNumber || e.caseId,
          users.find((u) => u.id === e.userId)?.name || e.userId,
          e.activity,
          (e.durationMinutes / 60).toFixed(2),
          e.billable ? 'Yes' : 'No',
          e.hourlyRate.toFixed(2),
          e.billable ? ((e.durationMinutes / 60) * e.hourlyRate).toFixed(2) : '0.00',
        ])
      );
    } else if (entity === 'hearings') {
      const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
      payload = hearings;
      csv = toCsv(
        ['Date', 'Time', 'Title', 'Case #', 'Type', 'Venue', 'Courtroom', 'Judge', 'Status'],
        hearings.map((h) => [
          h.date,
          h.time,
          h.title,
          cases.find((c) => c.id === h.caseId)?.caseNumber || h.caseId,
          h.hearingType,
          h.courtVenue,
          h.courtroom,
          h.judge,
          h.status,
        ])
      );
    } else if (entity === 'reports') {
      const summary = computeDashboardSummary();
      payload = summary;
      csv = toCsv(
        ['Practice Area', 'Case Count'],
        summary.casesByPracticeArea.map((r) => [r.practiceArea, r.count])
      );
      filename = 'legalsphere_practice_report';
    } else {
      res.status(404).json({ error: 'Unknown export entity.' });
      return;
    }

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      res.send(JSON.stringify(payload, null, 2));
    } else {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    }
  });

  // ---------------- Settings, Backup & Restore ----------------
  router.get('/settings', (_req, res) => {
    res.json(getSettings());
  });

  router.put(
    '/settings',
    requireRoles(['Administrator']),
    (req: AuthenticatedRequest, res) => {
      const current = getSettings();
      const practiceAreas = Array.isArray(req.body?.practiceAreas)
        ? Array.from(
            new Set(
              req.body.practiceAreas
                .map((p: unknown) => asTrimmedString(p, 80))
                .filter((p: string) => p.length > 0)
            )
          )
        : current.practiceAreas;

      const updated: FirmSettings = {
        ...current,
        firmName: asTrimmedString(req.body?.firmName ?? current.firmName, 140) || current.firmName,
        tagline: asTrimmedString(req.body?.tagline ?? current.tagline, 180),
        address: asTrimmedString(req.body?.address ?? current.address, 260),
        phone: asTrimmedString(req.body?.phone ?? current.phone, 50),
        email: asTrimmedString(req.body?.email ?? current.email, 160),
        website: asTrimmedString(req.body?.website ?? current.website, 160),
        taxId: asTrimmedString(req.body?.taxId ?? current.taxId, 60),
        currency: asTrimmedString(req.body?.currency ?? current.currency, 8).toUpperCase() || 'USD',
        defaultTaxRate: Math.min(50, asPositiveNumber(req.body?.defaultTaxRate ?? current.defaultTaxRate, 0)),
        defaultHourlyRate: asPositiveNumber(req.body?.defaultHourlyRate ?? current.defaultHourlyRate, 350),
        caseNumberPrefix:
          asTrimmedString(req.body?.caseNumberPrefix ?? current.caseNumberPrefix, 12)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '') || 'LS',
        caseNumberYear: Math.round(asPositiveNumber(req.body?.caseNumberYear ?? current.caseNumberYear, current.caseNumberYear)),
        caseNumberNextSeq: Math.max(1, Math.round(asPositiveNumber(req.body?.caseNumberNextSeq ?? current.caseNumberNextSeq, current.caseNumberNextSeq))),
        invoicePrefix:
          asTrimmedString(req.body?.invoicePrefix ?? current.invoicePrefix, 12)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '') || 'INV',
        invoiceNextSeq: Math.max(1, Math.round(asPositiveNumber(req.body?.invoiceNextSeq ?? current.invoiceNextSeq, current.invoiceNextSeq))),
        paymentTermsDays: Math.min(180, Math.max(1, Math.round(asPositiveNumber(req.body?.paymentTermsDays ?? current.paymentTermsDays, 30)))),
        practiceAreas: practiceAreas.length > 0 ? (practiceAreas as string[]) : current.practiceAreas,
        roleRates: {
          Administrator: asPositiveNumber(req.body?.roleRates?.Administrator ?? current.roleRates.Administrator, 460),
          Lawyer: asPositiveNumber(req.body?.roleRates?.Lawyer ?? current.roleRates.Lawyer, 365),
          Paralegal: asPositiveNumber(req.body?.roleRates?.Paralegal ?? current.roleRates.Paralegal, 175),
          'Office Staff': asPositiveNumber(req.body?.roleRates?.['Office Staff'] ?? current.roleRates['Office Staff'], 110),
        },
        disclaimer: asTrimmedString(req.body?.disclaimer ?? current.disclaimer, 600) || current.disclaimer,
      };
      writeJsonFile('settings.json', updated);
      recordActivity(req.authUser!.name, req.authUser!.role, 'Updated firm settings', 'Settings', 'firm', updated.firmName);
      res.json(updated);
    }
  );

  router.get(
    '/settings/backup',
    requireRoles(['Administrator']),
    (_req, res) => {
      const backup = {
        exportedAt: new Date().toISOString(),
        app: 'LegalSphere',
        clients: readJsonFile<ClientRecord[]>('clients.json', []),
        cases: readJsonFile<CaseRecord[]>('cases.json', []),
        documents: readJsonFile<DocumentRecord[]>('documents.json', []),
        hearings: readJsonFile<HearingRecord[]>('hearings.json', []),
        tasks: readJsonFile<TaskRecord[]>('tasks.json', []),
        timeEntries: readJsonFile<TimeEntryRecord[]>('time_entries.json', []),
        invoices: readJsonFile<InvoiceRecord[]>('invoices.json', []),
        activities: readJsonFile<ActivityRecord[]>('activities.json', []),
        settings: getSettings(),
      };
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="legalsphere_backup_${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(backup, null, 2));
    }
  );

  router.post(
    '/settings/restore',
    requireRoles(['Administrator']),
    (req: AuthenticatedRequest, res) => {
      const body = req.body;
      if (!body || body.app !== 'LegalSphere' || !Array.isArray(body.clients) || !Array.isArray(body.cases)) {
        res.status(400).json({ error: 'Invalid backup JSON file format.' });
        return;
      }
      writeJsonFile('clients.json', body.clients);
      writeJsonFile('cases.json', body.cases);
      if (Array.isArray(body.documents)) writeJsonFile('documents.json', body.documents);
      if (Array.isArray(body.hearings)) writeJsonFile('hearings.json', body.hearings);
      if (Array.isArray(body.tasks)) writeJsonFile('tasks.json', body.tasks);
      if (Array.isArray(body.timeEntries)) writeJsonFile('time_entries.json', body.timeEntries);
      if (Array.isArray(body.invoices)) writeJsonFile('invoices.json', body.invoices);
      if (Array.isArray(body.activities)) writeJsonFile('activities.json', body.activities);
      if (body.settings && typeof body.settings === 'object') {
        writeJsonFile('settings.json', { ...getSettings(), ...body.settings });
      }
      recordActivity(req.authUser!.name, req.authUser!.role, 'Restored backup archive', 'Settings', 'backup', 'Full practice records restored');
      res.json({ ok: true });
    }
  );

  return router;
}
