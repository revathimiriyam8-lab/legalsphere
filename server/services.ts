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
    (t) => (t.status === 'Pending' || t.status === 'In Progress') && t.dueDate < today
  ).length;

  const outstandingInvoices = invoices.filter(
    (i) => i.status === 'Issued' || i.status === 'Overdue'
  );
  const outstandingAmount = Number(
    outstandingInvoices.reduce((sum, i) => sum + Math.max(0, i.total - i.amountPaid), 0).toFixed(2)
  );
  const collectedRevenue = Number(
    invoices.reduce((sum, i) => sum + i.amountPaid, 0).toFixed(2)
  );

  // Case status counts
  const statusMap = new Map<string, number>();
  for (const c of cases) {
    statusMap.set(c.status, (statusMap.get(c.status) || 0) + 1);
  }
  const caseStatusOverview = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  // Practice area counts
  const practiceMap = new Map<string, number>();
  for (const c of cases) {
    practiceMap.set(c.practiceArea, (practiceMap.get(c.practiceArea) || 0) + 1);
  }
  const casesByPracticeArea = Array.from(practiceMap.entries())
    .map(([practiceArea, count]) => ({ practiceArea, count }))
    .sort((a, b) => b.count - a.count);

  // Monthly billing summary (last 6 months)
  const monthlyBilling: Array<{ month: string; invoiced: number; collected: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString('en-US', { month: 'short' });
    const invoiced = invoices
      .filter((inv) => inv.issueDate.startsWith(key) && inv.status !== 'Cancelled')
      .reduce((sum, inv) => sum + inv.total, 0);
    const collected = invoices.reduce((sum, inv) => {
      const monthPaid = inv.payments
        .filter((p) => p.date.startsWith(key))
        .reduce((ps, p) => ps + p.amount, 0);
      return sum + monthPaid;
    }, 0);
    monthlyBilling.push({
      month: label,
      invoiced: Number(invoiced.toFixed(2)),
      collected: Number(collected.toFixed(2)),
    });
  }

  // Lawyer workload
  const workload = users
    .filter((u) => u.active)
    .map((u) => {
      const assignedCases = cases.filter(
        (c) => c.status !== 'Closed' && (c.leadLawyerId === u.id || c.teamIds.includes(u.id))
      ).length;
      const openTasks = tasks.filter(
        (t) => t.assigneeId === u.id && (t.status === 'Pending' || t.status === 'In Progress')
      ).length;
      const minutes = timeEntries
        .filter((e) => e.userId === u.id)
        .reduce((sum, e) => sum + e.durationMinutes, 0);
      const billableMinutes = timeEntries
        .filter((e) => e.userId === u.id && e.billable)
        .reduce((sum, e) => sum + e.durationMinutes, 0);
      return {
        userId: u.id,
        name: u.name,
        role: u.role,
        title: u.title,
        practiceAreas: u.practiceAreas,
        hourlyRate: u.hourlyRate,
        assignedCases,
        openTasks,
        totalHours: Number((minutes / 60).toFixed(1)),
        billableHours: Number((billableMinutes / 60).toFixed(1)),
      };
    });

  const billableMinutesTotal = timeEntries
    .filter((e) => e.billable)
    .reduce((sum, e) => sum + e.durationMinutes, 0);
  const nonBillableMinutesTotal = timeEntries
    .filter((e) => !e.billable)
    .reduce((sum, e) => sum + e.durationMinutes, 0);
  const totalBillableValue = Number(
    timeEntries
      .filter((e) => e.billable)
      .reduce((sum, e) => sum + (e.durationMinutes / 60) * e.hourlyRate, 0)
      .toFixed(2)
  );

  // Client activity report
  const clientActivity = clients.map((cl) => {
    const clientCases = cases.filter((c) => c.clientId === cl.id).length;
    const clientInvoices = invoices.filter((inv) => inv.clientId === cl.id);
    const billed = Number(clientInvoices.reduce((s, inv) => s + inv.total, 0).toFixed(2));
    const paid = Number(clientInvoices.reduce((s, inv) => s + inv.amountPaid, 0).toFixed(2));
    return {
      clientId: cl.id,
      name: cl.name,
      clientType: cl.clientType,
      status: cl.status,
      caseCount: clientCases,
      interactions: cl.interactions.length,
      billed,
      paid,
      outstanding: Number(Math.max(0, billed - paid).toFixed(2)),
    };
  });

  return {
    metrics: {
      activeCases,
      totalCases: cases.length,
      newClients,
      totalClients: clients.length,
      upcomingHearings: upcomingHearingsList.length,
      pendingTasks,
      overdueTasks,
      outstandingInvoiceCount: outstandingInvoices.length,
      outstandingAmount,
      collectedRevenue,
      billableHours: Number((billableMinutesTotal / 60).toFixed(1)),
      nonBillableHours: Number((nonBillableMinutesTotal / 60).toFixed(1)),
      totalBillableValue,
    },
    upcomingHearings: upcomingHearingsList.slice(0, 5),
    caseStatusOverview,
    casesByPracticeArea,
    monthlyBilling,
    workload,
    clientActivity,
  };
}
