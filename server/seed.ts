import fs from 'fs';
import crypto from 'crypto';
import type {
  ActivityRecord,
  CaseRecord,
  ClientRecord,
  DocumentRecord,
  FirmSettings,
  HearingRecord,
  InvoiceRecord,
  TaskRecord,
  TimeEntryRecord,
  UserRecord,
} from './types.ts';
import {
  ensureDirectories,
  readJsonFile,
  resolveSafeDataPath,
  resolveSafeUploadPath,
  writeJsonFile,
} from './storage.ts';
import { hashPassword } from './auth.ts';

function isoOffsetDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoMonthsAgo(months: number, day = 12): string {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  d.setDate(Math.min(day, 28));
  return d.toISOString().slice(0, 10);
}

export function seedIfNeeded(): void {
  ensureDirectories();

  const settingsPath = resolveSafeDataPath('settings.json');
  if (fs.existsSync(settingsPath)) {
    return;
  }

  const initialPassword = () => crypto.randomBytes(24).toString('base64url');

  const users: UserRecord[] = [
    {
      id: 'usr_admin',
      name: 'Arthur Pendelton',
      email: 'arthur.pendelton@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Administrator',
      title: 'Managing Partner & Administrator',
      practiceAreas: ['Corporate Law', 'Commercial Litigation'],
      hourlyRate: 460,
      phone: '(212) 555-0140',
      avatarUrl: '/src/assets/images/avatar_managing_partner_1797834125391.jpg',
      active: true,
      createdAt: isoMonthsAgo(18, 4),
    },
    {
      id: 'usr_lawyer1',
      name: 'Evelyn Mercer',
      email: 'evelyn.mercer@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Lawyer',
      title: 'Senior Litigation Counsel',
      practiceAreas: ['Commercial Litigation', 'Employment Law'],
      hourlyRate: 390,
      phone: '(212) 555-0148',
      active: true,
      createdAt: isoMonthsAgo(14, 9),
    },
    {
      id: 'usr_lawyer2',
      name: 'Julian Vance',
      email: 'julian.vance@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Lawyer',
      title: 'Partner, Real Estate & Estates',
      practiceAreas: ['Real Estate', 'Estate Planning'],
      hourlyRate: 365,
      phone: '(212) 555-0155',
      active: true,
      createdAt: isoMonthsAgo(12, 15),
    },
    {
      id: 'usr_paralegal',
      name: 'Nadia Alvarez',
      email: 'nadia.alvarez@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Paralegal',
      title: 'Senior Case Paralegal',
      practiceAreas: ['Commercial Litigation', 'Intellectual Property', 'Corporate Law'],
      hourlyRate: 175,
      phone: '(212) 555-0162',
      active: true,
      createdAt: isoMonthsAgo(10, 2),
    },
    {
      id: 'usr_staff',
      name: 'Thomas Gallagher',
      email: 'thomas.gallagher@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Office Staff',
      title: 'Billing & Records Coordinator',
      practiceAreas: ['Office Operations'],
      hourlyRate: 110,
      phone: '(212) 555-0171',
      active: true,
      createdAt: isoMonthsAgo(9, 11),
    },
    {
      id: 'usr_lawyer3',
      name: 'Priya Nair',
      email: 'priya.nair@legalsphere.example',
      passwordHash: hashPassword(initialPassword()),
      role: 'Lawyer',
      title: 'Associate Counsel, IP & Corporate',
      practiceAreas: ['Intellectual Property', 'Corporate Law'],
      hourlyRate: 320,
      phone: '(212) 555-0184',
      active: true,
      createdAt: isoMonthsAgo(7, 20),
    },
  ];

  const clients: ClientRecord[] = [
    {
