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
    [timeEntries, caseId]
  );

  const totalsPreview = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.rate || 0), 0);
    const disc = Math.min(Math.max(0, Number(discount || 0)), subtotal);
    const base = Math.max(0, subtotal - disc);
    const tax = (base * Math.max(0, Number(taxRate || 0))) / 100;
    return { subtotal, disc, tax, total: base + tax };
  }, [items, discount, taxRate]);

  function openCreate() {
    setClientId(clients[0]?.id || '');
    setCaseId('');
    setItems([
      {
        description: 'Legal administrative services',
        kind: 'Service',
        quantity: 1,
        rate: settings.defaultHourlyRate,
        amount: settings.defaultHourlyRate,
      },
    ]);
    setDiscount('0');
    setTaxRate(String(settings.defaultTaxRate || 0));
    setCreateOpen(true);
  }

  function addTimeEntryLine(te: TimeEntry) {
    if (items.some((i) => i.timeEntryId === te.id)) return;
    const hrs = Number((te.durationMinutes / 60).toFixed(2));
    setItems((prev) => [
      ...prev,
      {
        description: `${te.activity} (${formatDate(te.date)})`,
        kind: 'Time',
        quantity: hrs,
        rate: te.hourlyRate,
        amount: Number((hrs * te.hourlyRate).toFixed(2)),
        timeEntryId: te.id,
      },
    ]);
  }

  function updateItem(idx: number, patch: Partial<InvoiceLineItem>) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        next.amount = Number((Number(next.quantity || 0) * Number(next.rate || 0)).toFixed(2));
        return next;
      })
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const created = await apiRequest<Invoice>('/invoices', {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          caseId: caseId || undefined,
          issueDate,
          dueDate,
          lineItems: items,
          discount: Number(discount || 0),
          taxRate: Number(taxRate || 0),
          notes,
          status: 'Draft',
        }),
      });
      setCreateOpen(false);
      await onRefresh();
      setNotice({ tone: 'success', message: `Created invoice ${created.invoiceNumber}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Could not create invoice.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(inv: Invoice, status: InvoiceStatus) {
    try {
      const updated = await apiRequest<Invoice>(`/invoices/${inv.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      if (viewInvoice?.id === inv.id) setViewInvoice(updated);
      await onRefresh();
      setNotice({ tone: 'success', message: `${inv.invoiceNumber} marked ${status}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Status update failed.' });
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInvoice) return;
    setNotice(null);
    try {
      const updated = await apiRequest<Invoice>(`/invoices/${payInvoice.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          method: payMethod,
          reference: payRef,
          date: new Date().toISOString().slice(0, 10),
        }),
      });
      setPayInvoice(null);
      setPayAmount('');
      setPayRef('');
      if (viewInvoice?.id === updated.id) setViewInvoice(updated);
      await onRefresh();
      setNotice({ tone: 'success', message: `Payment recorded on ${updated.invoiceNumber}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Payment failed.' });
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await apiRequest(`/invoices/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      if (viewInvoice?.id === confirmDelete.id) setViewInvoice(null);
      await onRefresh();
      setNotice({ tone: 'success', message: `Deleted ${confirmDelete.invoiceNumber}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }

  // Printable Full-Page Invoice View
  if (viewInvoice) {
    const cl = clientObj(viewInvoice.clientId);
    const balance = Math.max(0, viewInvoice.total - viewInvoice.amountPaid);
    return (
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setViewInvoice(null)}
            className={btnSecondaryClass}
          >
            Back to Invoices
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && viewInvoice.status === 'Draft' && (
              <button
                type="button"
                onClick={() => handleStatusChange(viewInvoice, 'Issued')}
                className={btnSecondaryClass}
              >
                Mark Issued
              </button>
            )}
            {canCreate && balance > 0.01 && viewInvoice.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => {
                  setPayInvoice(viewInvoice);
                  setPayAmount(balance.toFixed(2));
                }}
                className={btnSecondaryClass}
              >
                Record Payment
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className={btnPrimaryClass}
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
          </div>
        </div>

        <article className="print-surface mx-auto max-w-3xl rounded-lg border border-[#D8CEB5] bg-[#FFFFFF] p-8 sm:p-10">
          <div className="flex flex-col justify-between gap-6 border-b border-[#E8E0CC] pb-6 sm:flex-row">
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#421119]">
                {settings.firmName}
              </h1>
              <p className="mt-1 text-xs text-[#6B635E]">{settings.address}</p>
              <p className="text-xs text-[#6B635E]">
                {settings.phone} · {settings.email}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-display text-2xl font-semibold text-[#1F1C1B]">Statement of Account</p>
              <p className="mt-1 font-mono text-sm text-[#5C1A24] tabular-nums">
                {viewInvoice.invoiceNumber}
              </p>
              <p className={`mt-1 text-xs font-medium ${statusTextColor(viewInvoice.status)}`}>
                {viewInvoice.status}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[#8C827B]">Bill To</p>
              <p className="mt-1 font-semibold text-[#1F1C1B]">{cl?.name || 'Client'}</p>
              <p className="text-[#3E3936]">{cl?.address || ''}</p>
              <p className="text-[#6B635E]">{cl?.email || ''}</p>
            </div>
            <div>
              <p className="text-[#8C827B]">Reference Matter</p>
              <p className="mt-1 font-mono text-[#1F1C1B]">{caseRef(viewInvoice.caseId)}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[#8C827B]">Issued / Due</p>
              <p className="mt-1 font-mono text-[#1F1C1B] tabular-nums">
                {formatDate(viewInvoice.issueDate)}
              </p>
              <p className="font-mono text-[#6B635E] tabular-nums">
                Due {formatDate(viewInvoice.dueDate)}
              </p>
            </div>
          </div>

          <table className="mt-8 w-full text-left text-xs">
            <thead className="border-y border-[#E8E0CC] bg-[#F4EFE3]/60 text-[#5A524C]">
              <tr>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Qty / Hrs</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {viewInvoice.lineItems.map((li, i) => (
                <tr key={li.id || i}>
                  <td className="py-3 px-3 text-[#1F1C1B]">{li.description}</td>
                  <td className="py-3 px-3 text-[#6B635E]">{li.kind}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{li.quantity}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatCurrency(li.rate, settings.currency)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1F1C1B]">
                    {formatCurrency(li.amount, settings.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 ml-auto max-w-xs space-y-1.5 text-xs">
            <div className="flex justify-between text-[#3E3936]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(viewInvoice.subtotal, settings.currency)}
              </span>
            </div>
            {viewInvoice.discount > 0 && (
              <div className="flex justify-between text-[#3E3936]">
                <span>Discount</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(viewInvoice.discount, settings.currency)}
                </span>
              </div>
            )}
            {viewInvoice.taxAmount > 0 && (
              <div className="flex justify-between text-[#3E3936]">
                <span>Tax ({viewInvoice.taxRate}%)</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(viewInvoice.taxAmount, settings.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E8E0CC] pt-2 text-sm font-semibold text-[#1F1C1B]">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(viewInvoice.total, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#2D5A3D]">
              <span>Paid</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(viewInvoice.amountPaid, settings.currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E8E0CC] pt-2 text-sm font-semibold text-[#421119]">
              <span>Balance Due</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(balance, settings.currency)}
              </span>
            </div>
          </div>

          {viewInvoice.payments.length > 0 && (
            <div className="mt-8 border-t border-[#E8E0CC] pt-5">
              <p className="text-xs font-semibold text-[#3E3936]">Payment History</p>
              <div className="mt-2 divide-y divide-[#EDE7D8] text-xs">
                {viewInvoice.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2">
                    <span className="text-[#3E3936]">
                      {formatDate(p.date)} · {p.method} {p.reference ? `(${p.reference})` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-[#2D5A3D]">
                      {formatCurrency(p.amount, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {viewInvoice.notes && (
            <p className="mt-8 border-t border-[#EDE7D8] pt-4 text-xs text-[#6B635E]">
              {viewInvoice.notes}
            </p>
          )}
        </article>

        {/* Record Payment Modal works from invoice view too */}
        <Modal
          open={Boolean(payInvoice)}
          title={`Record Payment — ${payInvoice?.invoiceNumber || ''}`}
          onClose={() => setPayInvoice(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="pay-amt">Amount ({settings.currency}) *</label>
              <input
                id="pay-amt"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="pay-method">Payment Method</label>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                className={inputClass}
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Check">Check</option>
                <option value="Card">Card</option>
                <option value="Trust Account">Trust Account</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="pay-ref">Reference / Check #</label>
              <input
                id="pay-ref"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayInvoice(null)} className={btnSecondaryClass}>
                Cancel
              </button>
              <button type="submit" className={btnPrimaryClass}>
                Save Payment
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Billing & Invoices"
        subtitle="Create client statements, convert billable hours, record payments, and print invoices"
        actions={
          <>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/invoices?format=csv', 'invoices.csv')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/invoices?format=json', 'invoices.json')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              JSON
            </button>
            {canCreate && (
              <button type="button" onClick={openCreate} className={btnPrimaryClass}>
                <Plus className="h-4 w-4" />
                New Invoice
              </button>
            )}
          </>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <div className="mb-5 flex flex-wrap items-center gap-1 rounded-lg border border-[#E8E0CC] bg-[#F4EFE3] p-1 w-fit">
        {['All', ...STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === st ? 'bg-[#FFFFFF] text-[#421119] shadow-sm' : 'text-[#6B635E]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No invoices match this filter"
          description="Create a draft invoice from fixed fees, expenses, or unbilled time entries."
          actionLabel={canCreate ? 'Create Invoice' : undefined}
          onAction={canCreate ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Client &amp; Matter</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((inv) => {
                const bal = Math.max(0, inv.total - inv.amountPaid);
                return (
                  <tr key={inv.id} className="hover:bg-[#FAF7F0]">
                    <td className="px-4 py-3 font-mono text-xs text-[#5C1A24] tabular-nums whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setViewInvoice(inv)}
                        className="font-medium text-[#1F1C1B] hover:text-[#5C1A24] text-left"
                      >
                        {clientName(inv.clientId)}
                      </button>
                      <p className="text-xs text-[#6B635E]">{caseRef(inv.caseId)}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#6B635E] tabular-nums whitespace-nowrap">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#1F1C1B] tabular-nums">
                      {formatCurrency(inv.total, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#2D5A3D] tabular-nums">
                      {formatCurrency(inv.amountPaid, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-[#421119] tabular-nums">
                      {formatCurrency(bal, settings.currency)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(inv.status)}`}>
                      {inv.status}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setViewInvoice(inv)} className={btnGhostClass}>
                          View / Print
                        </button>
                        {canCreate && bal > 0.01 && inv.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayInvoice(inv);
                              setPayAmount(bal.toFixed(2));
                            }}
                            className={btnGhostClass}
                          >
                            Pay
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(inv)}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        title="Create Client Invoice"
        subtitle="Combine time entries, fixed fees, services, expenses, and discounts."
        onClose={() => setCreateOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="inv-client">Client *</label>
              <select
                id="inv-client"
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className={inputClass}
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="inv-case">Case (optional)</label>
              <select
                id="inv-case"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className={inputClass}
              >
                <option value="">All client matters</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>{c.caseNumber} · {c.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="inv-issue">Issue Date</label>
              <input id="inv-issue" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="inv-due">Due Date</label>
              <input id="inv-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          {/* Unbilled time entries picker */}
          {unbilledForCase.length > 0 && (
            <div className="rounded-md border border-[#E8E0CC] bg-[#F4EFE3]/60 p-3">
              <p className="text-xs font-medium text-[#3E3936]">Add unbilled time entries:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {unbilledForCase.slice(0, 6).map((te) => (
                  <button
                    key={te.id}
                    type="button"
                    onClick={() => addTimeEntryLine(te)}
                    className="rounded border border-[#D8CEB5] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#421119] hover:bg-[#F4E9EB]"
                  >
                    + {te.activity} ({(te.durationMinutes / 60).toFixed(1)}h)
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className={labelClass}>Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { description: '', kind: 'Service', quantity: 1, rate: 0, amount: 0 },
                  ])
                }
                className={btnGhostClass}
              >
                + Add Line
              </button>
            </div>
            {items.map((li, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  placeholder="Description"
                  value={li.description}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                  className={`${inputClass} col-span-5`}
                />
                <select
                  value={li.kind}
                  onChange={(e) => updateItem(idx, { kind: e.target.value as InvoiceLineItem['kind'] })}
                  className={`${inputClass} col-span-2`}
                >
                  <option value="Service">Service</option>
                  <option value="Time">Time</option>
                  <option value="Fixed Fee">Fixed Fee</option>
                  <option value="Expense">Expense</option>
                </select>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  value={li.quantity}
                  onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                  className={`${inputClass} col-span-2 font-mono tabular-nums`}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={li.rate}
                  onChange={(e) => updateItem(idx, { rate: Number(e.target.value) })}
                  className={`${inputClass} col-span-2 font-mono tabular-nums`}
                />
                <button
                  type="button"
                  disabled={items.length === 1}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-[#8B2028] disabled:opacity-30"
                  aria-label="Remove line item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[#E8E0CC] pt-4 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="inv-disc">Discount ({settings.currency})</label>
              <input id="inv-disc" type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="inv-tax">Tax Rate (%)</label>
              <input id="inv-tax" type="number" min="0" max="50" step="0.1" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={inputClass} />
            </div>
            <div className="rounded-md border border-[#E8E0CC] bg-[#FFFFFF] px-4 py-2 text-right">
              <p className="text-[11px] text-[#6B635E]">Invoice Total</p>
              <p className="font-mono text-xl font-semibold text-[#421119] tabular-nums">
                {formatCurrency(totalsPreview.total, settings.currency)}
              </p>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="inv-notes">Invoice Notes</label>
            <input id="inv-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Creating...' : 'Save Draft Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal (from table) */}
      <Modal
        open={Boolean(payInvoice)}
        title={`Record Payment — ${payInvoice?.invoiceNumber || ''}`}
        onClose={() => setPayInvoice(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="pay-amt-t">Amount ({settings.currency}) *</label>
            <input id="pay-amt-t" type="number" step="0.01" min="0.01" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="pay-method-t">Method</label>
            <select id="pay-method-t" value={payMethod} onChange={(e) => setPayMethod(e.target.value as typeof payMethod)} className={inputClass}>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Check">Check</option>
              <option value="Card">Card</option>
              <option value="Trust Account">Trust Account</option>
              <option value="Cash">Cash</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="pay-ref-t">Reference</label>
            <input id="pay-ref-t" value={payRef} onChange={(e) => setPayRef(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayInvoice(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Payment</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete invoice?"
        message={`This permanently removes ${confirmDelete?.invoiceNumber}.`}
        confirmLabel="Delete Invoice"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
