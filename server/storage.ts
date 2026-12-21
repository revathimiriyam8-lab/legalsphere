import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { ActivityRecord, UserRole } from './types.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function resolveSafeDataPath(filename: string): string {
  const safeName = path.basename(filename);
  const resolved = path.resolve(DATA_DIR, safeName);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data file path');
  }
  return resolved;
}

export function resolveSafeUploadPath(storedFileName: string): string {
  const safeName = path.basename(storedFileName);
  if (!safeName || safeName === '.' || safeName === '..') {
    throw new Error('Invalid upload file name');
  }
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Access outside uploads directory is forbidden');
  }
  return resolved;
}

export function readJsonFile<T>(filename: string, fallback: T): T {
  ensureDirectories();
  const target = resolveSafeDataPath(filename);
  if (!fs.existsSync(target)) {
    return fallback;
  }
  const raw = fs.readFileSync(target, 'utf-8');
  return JSON.parse(raw) as T;
}

export function writeJsonFile<T>(filename: string, data: T): void {
  ensureDirectories();
  const target = resolveSafeDataPath(filename);
  const tempPath = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, target);
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function sanitizeOriginalFileName(name: string): string {
  const base = path.basename(name || 'document');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return cleaned.slice(0, 120) || 'document';
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(neutralizeCsvCell).join(','),
    ...rows.map((row) => row.map(neutralizeCsvCell).join(',')),
  ];
  return lines.join('\n');
}

export function recordActivity(
  actorName: string,
  actorRole: UserRole,
  action: string,
  entityType: string,
  entityId: string,
  detail: string
): void {
  const activities = readJsonFile<ActivityRecord[]>('activities.json', []);
  const entry: ActivityRecord = {
    id: createId('act'),
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    action,
    entityType,
    entityId,
    detail,
  };
  activities.unshift(entry);
  writeJsonFile('activities.json', activities.slice(0, 200));
}

export function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function asTrimmedString(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function asPositiveNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}
