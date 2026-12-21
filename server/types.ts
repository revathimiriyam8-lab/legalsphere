export type UserRole = 'Administrator' | 'Lawyer' | 'Paralegal' | 'Office Staff';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  title: string;
  practiceAreas: string[];
  hourlyRate: number;
  phone: string;
  avatarUrl?: string;
  active: boolean;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface ClientInteraction {
  id: string;
  date: string;
  type: 'Call' | 'Email' | 'Meeting' | 'Letter' | 'Note';
  summary: string;
  authorId: string;
  authorName: string;
}

export interface ClientRecord {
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

export interface CaseRecord {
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

export interface DocumentRecord {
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

export interface HearingRecord {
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

export interface TaskRecord {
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

export interface TimeEntryRecord {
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
  id: string;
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

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  clientId: string;
  caseId?: string;
  issueDate: string;
