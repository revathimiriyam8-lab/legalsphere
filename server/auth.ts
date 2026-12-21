import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { PublicUser, UserRecord, UserRole } from './types.ts';
import { readJsonFile } from './storage.ts';

interface SessionInfo {
  userId: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const sessions = new Map<string, SessionInfo>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _removed, ...rest } = user;
  return rest;
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

export function revokeSession(token: string): void {
  sessions.delete(token);
}

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
  authToken?: string;
}
