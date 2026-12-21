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
