export type UserRole = 'Administrator' | 'Lawyer' | 'Paralegal' | 'Office Staff';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  practiceAreas: string[];
  hourlyRate: number;
  phone: string;
  avatarUrl?: string;
  active: boolean;
  createdAt: string;
  assignedCases?: number;
  openTasks?: number;
  totalHours?: number;
  billableHours?: number;
}

export interface ClientInteraction {
  id: string;
  date: string;
  type: 'Call' | 'Email' | 'Meeting' | 'Letter' | 'Note';
  summary: string;
  authorId: string;
  authorName: string;
}

export interface Client {
  id: string;
  name: string;
  clientType: 'Individual' | 'Organization';
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  preferredContact: 'Email' | 'Phone' | 'Mail' | 'In-Person';
  status: 'Active' | 'Prospective' | 'Archived';
  notes: string;
  interactions: ClientInteraction[];
  createdAt: string;
  caseCount?: number;
  associatedCases?: Array<{ id: string; caseNumber: string; title: string; status: string }>;
}

export interface CaseTimelineEvent {
  id: string;
  date: string;
  title: string;
  description: string;
  actorName: string;
  category: 'Status' | 'Document' | 'Hearing' | 'Task' | 'Billing' | 'Note';
}

export type CaseStatus = 'Open' | 'Discovery' | 'In Court' | 'On Hold' | 'Closed';
export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface CaseItem {
  id: string;
  caseNumber: string;
  title: string;
  description: string;
  clientId: string;
  practiceArea: string;
  leadLawyerId: string;
  teamIds: string[];
  openingDate: string;
  priority: PriorityLevel;
  status: CaseStatus;
  opposingParty: string;
  opposingCounsel: string;
  courtVenue: string;
  timeline: CaseTimelineEvent[];
  createdAt: string;
}

export type DocumentCategory =
  | 'Contracts'
  | 'Evidence'
  | 'Correspondence'
  | 'Pleadings'
  | 'Other';

export interface DocumentVersion {
  version: number;
  storedFileName: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  notes: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  category: DocumentCategory;
  documentDate: string;
  caseId: string;
  description: string;
  currentVersion: number;
  versions: DocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface Hearing {
  id: string;
  caseId: string;
  title: string;
  hearingType: string;
  courtVenue: string;
  courtroom: string;
  judge: string;
  date: string;
  time: string;
  preparationNotes: string;
  status: 'Scheduled' | 'Completed' | 'Adjourned' | 'Cancelled';
  createdBy: string;
  createdAt: string;
}

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  caseId?: string;
  clientId?: string;
  assigneeId: string;
  priority: PriorityLevel;
  dueDate: string;
  status: TaskStatus;
  completedAt?: string;
  completedBy?: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  caseId: string;
  userId: string;
  date: string;
  durationMinutes: number;
  activity: string;
  description: string;
  billable: boolean;
  hourlyRate: number;
  invoicedId?: string;
  createdAt: string;
}

export interface InvoiceLineItem {
  id?: string;
  description: string;
  kind: 'Service' | 'Time' | 'Fixed Fee' | 'Expense';
  quantity: number;
  rate: number;
  amount: number;
  timeEntryId?: string;
}

export interface InvoicePayment {
  id: string;
  date: string;
  amount: number;
  method: 'Bank Transfer' | 'Check' | 'Card' | 'Trust Account' | 'Cash';
  reference: string;
  recordedBy: string;
}

export type InvoiceStatus = 'Draft' | 'Issued' | 'Paid' | 'Overdue' | 'Cancelled';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  caseId?: string;
  issueDate: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  discount: number;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  status: InvoiceStatus;
  notes: string;
  payments: InvoicePayment[];
  createdAt: string;
}

export interface Activity {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
}

export interface FirmSettings {
  firmName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxId: string;
  currency: string;
  defaultTaxRate: number;
  defaultHourlyRate: number;
  caseNumberPrefix: string;
  caseNumberYear: number;
  caseNumberNextSeq: number;
  invoicePrefix: string;
  invoiceNextSeq: number;
  paymentTermsDays: number;
  practiceAreas: string[];
  roleRates: Record<UserRole, number>;
  disclaimer: string;
}

export interface DashboardData {
  metrics: {
    activeCases: number;
    totalCases: number;
    newClients: number;
    totalClients: number;
    upcomingHearings: number;
    pendingTasks: number;
    overdueTasks: number;
    outstandingInvoiceCount: number;
    outstandingAmount: number;
    collectedRevenue: number;
    billableHours: number;
    nonBillableHours: number;
    totalBillableValue: number;
  };
  upcomingHearings: Hearing[];
  caseStatusOverview: Array<{ status: string; count: number }>;
  casesByPracticeArea: Array<{ practiceArea: string; count: number }>;
  monthlyBilling: Array<{ month: string; invoiced: number; collected: number }>;
  workload: Array<{
    userId: string;
    name: string;
    role: UserRole;
    title: string;
    practiceAreas: string[];
    hourlyRate: number;
    assignedCases: number;
    openTasks: number;
    totalHours: number;
    billableHours: number;
  }>;
  clientActivity: Array<{
    clientId: string;
    name: string;
    clientType: string;
    status: string;
    caseCount: number;
    interactions: number;
    billed: number;
    paid: number;
    outstanding: number;
  }>;
  recentActivities: Activity[];
  caseLookup: Array<{ id: string; caseNumber: string; title: string }>;
  clientLookup: Array<{ id: string; name: string }>;
  currency: string;
  disclaimer: string;
}

export type AppSection =
  | 'dashboard'
  | 'clients'
  | 'cases'
  | 'documents'
  | 'hearings'
  | 'tasks'
  | 'time'
  | 'billing'
  | 'team'
  | 'reports'
  | 'settings';
