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
