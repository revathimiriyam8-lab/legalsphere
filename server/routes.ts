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

