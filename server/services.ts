import type {
  CaseRecord,
  ClientRecord,
  FirmSettings,
  HearingRecord,
  InvoiceLineItem,
  InvoiceRecord,
  TaskRecord,
  TimeEntryRecord,
  UserRecord,
} from './types.ts';
import { readJsonFile, writeJsonFile } from './storage.ts';

export function nextCaseNumber(): string {
  const settings = readJsonFile<FirmSettings>('settings.json', {} as FirmSettings);
  const year = settings.caseNumberYear || new Date().getFullYear();
  const seq = settings.caseNumberNextSeq || 1;
  const prefix = (settings.caseNumberPrefix || 'LS').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const formatted = `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
  settings.caseNumberNextSeq = seq + 1;
  writeJsonFile('settings.json', settings);
  return formatted;
}

export function nextInvoiceNumber(): string {
  const settings = readJsonFile<FirmSettings>('settings.json', {} as FirmSettings);
  const year = new Date().getFullYear();
  const seq = settings.invoiceNextSeq || 1;
  const prefix = (settings.invoicePrefix || 'INV').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const formatted = `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
  settings.invoiceNextSeq = seq + 1;
  writeJsonFile('settings.json', settings);
  return formatted;
}

export function calculateInvoiceTotals(
  lineItems: InvoiceLineItem[],
  discount: number,
  taxRate: number
): { subtotal: number; taxAmount: number; total: number } {
  const subtotal = Number(
    lineItems.reduce((sum, item) => sum + item.quantity * item.rate, 0).toFixed(2)
  );
  const safeDiscount = Math.min(Math.max(0, discount), subtotal);
  const taxableBase = Math.max(0, subtotal - safeDiscount);
  const safeTaxRate = Math.min(Math.max(0, taxRate), 50);
  const taxAmount = Number(((taxableBase * safeTaxRate) / 100).toFixed(2));
  const total = Number((taxableBase + taxAmount).toFixed(2));
  return { subtotal, taxAmount, total };
}

export function computeDashboardSummary() {
  const clients = readJsonFile<ClientRecord[]>('clients.json', []);
  const cases = readJsonFile<CaseRecord[]>('cases.json', []);
  const hearings = readJsonFile<HearingRecord[]>('hearings.json', []);
  const tasks = readJsonFile<TaskRecord[]>('tasks.json', []);
  const timeEntries = readJsonFile<TimeEntryRecord[]>('time_entries.json', []);
  const invoices = readJsonFile<InvoiceRecord[]>('invoices.json', []);
  const users = readJsonFile<UserRecord[]>('users.json', []);

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10);

  const activeCases = cases.filter((c) => c.status !== 'Closed').length;
  const newClients = clients.filter((c) => c.createdAt >= thirtyDaysAgo).length;
  const upcomingHearingsList = hearings
    .filter((h) => h.status === 'Scheduled' && h.date >= today)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const pendingTasks = tasks.filter(
    (t) => t.status === 'Pending' || t.status === 'In Progress'
  ).length;
  const overdueTasks = tasks.filter(
