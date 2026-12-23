import React, { useMemo, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { CaseItem, FirmSettings, TimeEntry, User } from '../types.ts';
import {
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
} from './ui.tsx';

interface TimeTrackingModuleProps {
  entries: TimeEntry[];
  cases: CaseItem[];
  team: User[];
  settings: FirmSettings;
  user: User;
  onRefresh: () => Promise<void>;
}

export function TimeTrackingModule({
  entries,
  cases,
  team,
  settings,
  user,
  onRefresh,
}: TimeTrackingModuleProps) {
  const [billableFilter, setBillableFilter] = useState<'all' | 'billable' | 'nonbillable'>('all');
  const [userFilter, setUserFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    caseId: '',
    userId: user.id,
    date: new Date().toISOString().slice(0, 10),
    hours: '1.5',
    activity: 'Legal Research & Review',
    description: '',
    billable: true,
    hourlyRate: String(user.hourlyRate || settings.defaultHourlyRate),
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<TimeEntry | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const memberName = (id: string) => team.find((u) => u.id === id)?.name || 'Staff';
  const caseLabel = (id: string) => {
    const c = cases.find((x) => x.id === id);
    return c ? `${c.caseNumber} · ${c.title}` : '—';
  };

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (userFilter !== 'All' && e.userId !== userFilter) return false;
      if (billableFilter === 'billable' && !e.billable) return false;
      if (billableFilter === 'nonbillable' && e.billable) return false;
      return true;
    });
  }, [entries, userFilter, billableFilter]);

  const summary = useMemo(() => {
    const billableMins = filtered.filter((e) => e.billable).reduce((s, e) => s + e.durationMinutes, 0);
    const nonBillableMins = filtered.filter((e) => !e.billable).reduce((s, e) => s + e.durationMinutes, 0);
    const billableValue = filtered
      .filter((e) => e.billable)
      .reduce((s, e) => s + (e.durationMinutes / 60) * e.hourlyRate, 0);
    const unbilledValue = filtered
      .filter((e) => e.billable && !e.invoicedId)
      .reduce((s, e) => s + (e.durationMinutes / 60) * e.hourlyRate, 0);
    return {
      billableHours: (billableMins / 60).toFixed(2),
      nonBillableHours: (nonBillableMins / 60).toFixed(2),
      billableValue,
      unbilledValue,
    };
  }, [filtered]);

  function openCreate() {
    setForm({
      caseId: cases[0]?.id || '',
      userId: user.id,
      date: new Date().toISOString().slice(0, 10),
      hours: '1.0',
      activity: 'Document Review',
      description: '',
      billable: true,
      hourlyRate: String(user.hourlyRate || settings.defaultHourlyRate),
    });
    setModalOpen(true);
  }

  function handleUserChange(nextId: string) {
    const member = team.find((t) => t.id === nextId);
    setForm((prev) => ({
      ...prev,
      userId: nextId,
      hourlyRate: String(member?.hourlyRate || settings.defaultHourlyRate),
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const hrs = Number(form.hours);
    if (!Number.isFinite(hrs) || hrs <= 0) {
      setNotice({ tone: 'error', message: 'Enter a valid duration greater than zero.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/time-entries', {
        method: 'POST',
        body: JSON.stringify({
          caseId: form.caseId,
          userId: form.userId,
          date: form.date,
          durationMinutes: Math.round(hrs * 60),
          activity: form.activity,
          description: form.description,
          billable: form.billable,
          hourlyRate: Number(form.hourlyRate),
        }),
      });
      setModalOpen(false);
      await onRefresh();
      setNotice({ tone: 'success', message: `Logged ${hrs.toFixed(2)} hours.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await apiRequest(`/time-entries/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      await onRefresh();
      setNotice({ tone: 'success', message: 'Time entry deleted.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Time Tracking"
        subtitle="Record billable and non-billable hours using configurable hourly billing rates"
        actions={
          <>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/time-entries?format=csv', 'timesheets.csv')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Log Time
            </button>
          </>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      {/* Timesheet Summary Strip */}
      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#E8E0CC] md:grid-cols-4">
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Billable Hours</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1C1B] tabular-nums">
            {summary.billableHours}
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Non-Billable Hours</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1C1B] tabular-nums">
            {summary.nonBillableHours}
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Total Billable Value</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#421119] tabular-nums">
            {formatCurrency(summary.billableValue, settings.currency)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Unbilled Time Ready</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#8D6E3B] tabular-nums">
            {formatCurrency(summary.unbilledValue, settings.currency)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#E8E0CC] bg-[#F4EFE3] p-1">
          {(
            [
              ['all', 'All Entries'],
              ['billable', 'Billable'],
              ['nonbillable', 'Non-Billable'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBillableFilter(key)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                billableFilter === key ? 'bg-[#FFFFFF] text-[#421119] shadow-sm' : 'text-[#6B635E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className={`${inputClass} w-52`}
        >
          <option value="All">All staff</option>
          {team.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No time entries recorded"
          description="Log billable or non-billable time against any matter to populate timesheets and invoice calculations."
          actionLabel="Log First Entry"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Matter &amp; Activity</th>
                <th className="px-4 py-3 text-right">Hours</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((e) => {
                const hrs = e.durationMinutes / 60;
                const amount = e.billable ? hrs * e.hourlyRate : 0;
                return (
                  <tr key={e.id} className="hover:bg-[#FAF7F0]">
                    <td className="px-4 py-3 font-mono text-xs text-[#6B635E] tabular-nums whitespace-nowrap">
                      {formatDate(e.date)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#1F1C1B]">
                      {memberName(e.userId)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-[#1F1C1B]">{e.activity}</p>
                      <p className="text-[11px] text-[#6B635E] truncate max-w-sm">
                        {caseLabel(e.caseId)} {e.description ? `· ${e.description}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#1F1C1B] tabular-nums">
                      {hrs.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#6B635E] tabular-nums">
                      {formatCurrency(e.hourlyRate, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-[#421119] tabular-nums">
                      {e.billable ? formatCurrency(amount, settings.currency) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5A524C]">
                      {!e.billable ? 'Non-billable' : e.invoicedId ? 'Invoiced' : 'Unbilled'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(e)}
                        className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Log Time Entry"
        subtitle="Billable amounts automatically calculate from duration and hourly rate."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="tm-case">Matter *</label>
              <select
                id="tm-case"
                required
                value={form.caseId}
                onChange={(e) => setForm({ ...form, caseId: e.target.value })}
                className={inputClass}
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>{c.caseNumber} · {c.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tm-user">Timekeeper</label>
              <select
                id="tm-user"
                value={form.userId}
                onChange={(e) => handleUserChange(e.target.value)}
                className={inputClass}
              >
                {team.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} (${u.hourlyRate}/hr)</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tm-date">Date</label>
              <input
                id="tm-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="tm-hours">Duration (hours) *</label>
              <input
                id="tm-hours"
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                required
                value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="tm-rate">Hourly Rate ({settings.currency})</label>
              <input
                id="tm-rate"
                type="number"
                min="0"
                step="1"
                required
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="tm-activity">Activity *</label>
              <input
                id="tm-activity"
                required
                value={form.activity}
                onChange={(e) => setForm({ ...form, activity: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="tm-desc">Work Description</label>
              <textarea
                id="tm-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-[#1F1C1B]">
                <input
                  type="checkbox"
                  checked={form.billable}
                  onChange={(e) => setForm({ ...form, billable: e.target.checked })}
                  className="accent-[#5C1A24]"
                />
                Billable time ({formatCurrency(form.billable ? Number(form.hours || 0) * Number(form.hourlyRate || 0) : 0, settings.currency)})
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : 'Save Time Entry'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete time entry?"
        message="This removes the logged hours from timesheets."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
