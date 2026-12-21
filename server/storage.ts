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
