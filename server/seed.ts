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
      id: 'cli_1',
      name: 'Northbridge Holdings LLC',
      clientType: 'Organization',
      contactPerson: 'Margaret Holloway',
      email: 'm.holloway@northbridge.example',
      phone: '(212) 555-0211',
      address: '415 Madison Avenue, Suite 1400, New York, NY 10017',
      preferredContact: 'Email',
      status: 'Active',
      notes: 'Long-standing corporate retainer client. Requires quarterly matter status summary before board meetings.',
      interactions: [
        {
          id: 'int_1',
          date: isoOffsetDays(-6),
          type: 'Meeting',
          summary: 'Quarterly governance review covering vendor indemnity terms and pending lease renewal.',
          authorId: 'usr_admin',
          authorName: 'Arthur Pendelton',
        },
        {
          id: 'int_2',
          date: isoOffsetDays(-19),
          type: 'Email',
          summary: 'Delivered draft closing checklist for warehouse acquisition.',
          authorId: 'usr_lawyer2',
          authorName: 'Julian Vance',
        },
      ],
      createdAt: isoMonthsAgo(11, 3),
    },
    {
      id: 'cli_2',
      name: 'Redwood Textile Imports',
      clientType: 'Organization',
      contactPerson: 'David Chen',
      email: 'd.chen@redwoodtextiles.example',
      phone: '(917) 555-0288',
      address: '88 Mercer Street, Floor 4, New York, NY 10012',
      preferredContact: 'Phone',
      status: 'Active',
      notes: 'Commercial dispute with maritime carrier regarding delayed shipment.',
      interactions: [
        {
          id: 'int_3',
          date: isoOffsetDays(-3),
          type: 'Call',
          summary: 'Confirmed availability of warehouse manager for upcoming witness interview.',
          authorId: 'usr_lawyer1',
          authorName: 'Evelyn Mercer',
        },
      ],
      createdAt: isoMonthsAgo(5, 14),
    },
    {
      id: 'cli_3',
      name: 'Clara Whittaker',
      clientType: 'Individual',
      contactPerson: 'Clara Whittaker',
      email: 'clara.whittaker@mail.example',
      phone: '(646) 555-0342',
      address: '214 West 84th Street, Apt 6B, New York, NY 10024',
      preferredContact: 'Email',
      status: 'Active',
      notes: 'Estate administration and charitable trust restructuring for family assets.',
      interactions: [
        {
          id: 'int_4',
          date: isoOffsetDays(-8),
          type: 'Letter',
          summary: 'Sent physical copies of revised beneficiary schedule for signature review.',
          authorId: 'usr_lawyer2',
          authorName: 'Julian Vance',
        },
      ],
      createdAt: isoMonthsAgo(4, 9),
    },
    {
      id: 'cli_4',
      name: 'Verbena Botanicals Inc.',
      clientType: 'Organization',
      contactPerson: 'Simone Laurent',
      email: 's.laurent@verbena.example',
      phone: '(212) 555-0399',
      address: '190 Lafayette Street, New York, NY 10013',
      preferredContact: 'Email',
      status: 'Active',
      notes: 'Trademark portfolio management and international licensing agreements.',
      interactions: [
        {
          id: 'int_5',
          date: isoOffsetDays(-2),
          type: 'Email',
          summary: 'Shared updated filing receipt summary for European mark classes 3 and 35.',
          authorId: 'usr_lawyer3',
          authorName: 'Priya Nair',
        },
      ],
      createdAt: isoMonthsAgo(3, 18),
    },
    {
      id: 'cli_5',
      name: 'Daniel Kowalski',
      clientType: 'Individual',
      contactPerson: 'Daniel Kowalski',
      email: 'd.kowalski@mail.example',
      phone: '(718) 555-0412',
      address: '62 Montague Street, Brooklyn, NY 11201',
      preferredContact: 'Phone',
      status: 'Active',
      notes: 'Employment severance negotiation and non-solicitation review.',
      interactions: [
        {
          id: 'int_6',
          date: isoOffsetDays(-4),
          type: 'Call',
          summary: 'Walked through timeline for counter-proposal response.',
          authorId: 'usr_lawyer1',
          authorName: 'Evelyn Mercer',
        },
      ],
      createdAt: isoOffsetDays(-22),
    },
    {
      id: 'cli_6',
      name: 'Alder & Finch Architects',
      clientType: 'Organization',
      contactPerson: 'Graham Finch',
      email: 'g.finch@alderfinch.example',
      phone: '(212) 555-0477',
      address: '305 Broadway, Suite 920, New York, NY 10007',
