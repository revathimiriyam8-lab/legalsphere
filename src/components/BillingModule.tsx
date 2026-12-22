import React, { useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type {
  CaseItem,
  Client,
  FirmSettings,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  TimeEntry,
  User,
} from '../types.ts';
import {
  btnGhostClass,
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  formatCurrency,
  formatDate,
  inputClass,
  labelClass,
  Modal,
  NoticeBanner,
  SectionHeader,
  statusTextColor,
} from './ui.tsx';

interface BillingModuleProps {
  invoices: Invoice[];
  clients: Client[];
  cases: CaseItem[];
  timeEntries: TimeEntry[];
  settings: FirmSettings;
  user: User;
  onRefresh: () => Promise<void>;
}

const STATUSES: InvoiceStatus[] = ['Draft', 'Issued', 'Paid', 'Overdue', 'Cancelled'];

export function BillingModule({
  invoices,
  clients,
  cases,
  timeEntries,
  settings,
  user,
  onRefresh,
}: BillingModuleProps) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [createOpen, setCreateOpen] = useState(false);

  const [clientId, setClientId] = useState('');
  const [caseId, setCaseId] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState(String(settings.defaultTaxRate || 0));
  const [notes, setNotes] = useState('Net 30 days. Reference invoice number with payment.');
  const [items, setItems] = useState<InvoiceLineItem[]>([
    { description: '', kind: 'Service', quantity: 1, rate: settings.defaultHourlyRate, amount: settings.defaultHourlyRate },
  ]);
  const [saving, setSaving] = useState(false);

  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Bank Transfer' | 'Check' | 'Card' | 'Trust Account' | 'Cash'>('Bank Transfer');
  const [payRef, setPayRef] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<Invoice | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const canCreate = user.role !== 'Paralegal';
  const canDelete = user.role === 'Administrator' || user.role === 'Lawyer';
  const clientName = (id: string) => clients.find((c) => c.id === id)?.name || 'Unknown';
  const clientObj = (id: string) => clients.find((c) => c.id === id);
  const caseRef = (id?: string) => cases.find((c) => c.id === id)?.caseNumber || '—';

  const filtered = useMemo(
    () => invoices.filter((inv) => (statusFilter === 'All' ? true : inv.status === statusFilter)),
    [invoices, statusFilter]
  );

  const unbilledForCase = useMemo(
    () =>
      timeEntries.filter(
        (te) => te.billable && !te.invoicedId && (!caseId || te.caseId === caseId)
      ),
