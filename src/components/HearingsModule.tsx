import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { CaseItem, Hearing, User } from '../types.ts';
import {
  btnGhostClass,
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  formatDate,
  inputClass,
  labelClass,
  Modal,
  NoticeBanner,
  SectionHeader,
  statusTextColor,
} from './ui.tsx';

interface HearingsModuleProps {
  hearings: Hearing[];
  cases: CaseItem[];
  user: User;
  onRefresh: () => Promise<void>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function HearingsModule({ hearings, cases, user, onRefresh }: HearingsModuleProps) {
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [monthOffset, setMonthOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Hearing | null>(null);
  const [form, setForm] = useState({
    caseId: '',
    title: '',
    hearingType: 'Status Conference',
    courtVenue: '',
    courtroom: '',
    judge: '',
    date: new Date().toISOString().slice(0, 10),
    time: '09:30',
    preparationNotes: '',
    status: 'Scheduled' as Hearing['status'],
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Hearing | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const canDelete = user.role !== 'Office Staff';
  const caseLabel = (id: string) => {
    const c = cases.find((x) => x.id === id);
    return c ? `${c.caseNumber} · ${c.title}` : 'Unlinked';
  };

  const today = new Date().toISOString().slice(0, 10);
  const sevenDaysAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const soonHearings = hearings.filter(
    (h) => h.status === 'Scheduled' && h.date >= today && h.date <= sevenDaysAhead
  );

  const filtered = useMemo(
    () => hearings.filter((h) => (statusFilter === 'All' ? true : h.status === statusFilter)),
    [hearings, statusFilter]
  );

  const currentMonthDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const calendarCells = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null; items: Hearing[] }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ iso: null, day: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        iso,
        day: d,
        items: filtered.filter((h) => h.date === iso),
      });
    }
    return cells;
  }, [currentMonthDate, filtered]);

  function openCreate(defaultDate?: string) {
    setEditing(null);
    setForm({
      caseId: cases[0]?.id || '',
      title: '',
      hearingType: 'Status Conference',
      courtVenue: cases[0]?.courtVenue || '',
      courtroom: '',
      judge: '',
      date: defaultDate || today,
      time: '09:30',
      preparationNotes: '',
      status: 'Scheduled',
    });
    setModalOpen(true);
  }

  function openEdit(h: Hearing) {
    setEditing(h);
    setForm({
      caseId: h.caseId,
      title: h.title,
      hearingType: h.hearingType,
      courtVenue: h.courtVenue,
      courtroom: h.courtroom,
      judge: h.judge,
      date: h.date,
      time: h.time,
      preparationNotes: h.preparationNotes,
      status: h.status,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await apiRequest(`/hearings/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Updated hearing "${form.title}".` });
      } else {
        await apiRequest('/hearings', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Scheduled "${form.title}" on ${form.date}.` });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setNotice(null);
    try {
      await apiRequest(`/hearings/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      await onRefresh();
      setNotice({ tone: 'success', message: 'Hearing removed from docket.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Hearings & Calendar"
        subtitle="Court dates, conferences, mediation sessions, and preparation notes"
        actions={
          <>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/hearings?format=csv', 'hearings.csv')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" onClick={() => openCreate()} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Schedule Hearing
            </button>
          </>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      {/* Upcoming Hearing In-App Alert */}
      {soonHearings.length > 0 && (
        <div className="mb-5 rounded-md border border-[#E0D2B5] bg-[#FAF4E8] px-4 py-3 text-xs text-[#5A4420]">
          <span className="font-semibold">Upcoming within 7 days:</span>{' '}
          {soonHearings
            .map((h) => `${h.title} (${formatDate(h.date)} at ${h.time})`)
            .join(' · ')}
        </div>
      )}

      {/* Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#E8E0CC] bg-[#F4EFE3] p-1">
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              view === 'calendar' ? 'bg-[#FFFFFF] text-[#421119] shadow-sm' : 'text-[#6B635E]'
            }`}
          >
            Calendar View
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              view === 'list' ? 'bg-[#FFFFFF] text-[#421119] shadow-sm' : 'text-[#6B635E]'
            }`}
          >
            List View
          </button>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${inputClass} w-40`}
          >
            <option value="All">All statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Completed">Completed</option>
            <option value="Adjourned">Adjourned</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {view === 'calendar' && (
            <div className="flex items-center gap-1 rounded-md border border-[#D8CEB5] bg-[#FFFFFF] px-1 py-1">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="rounded p-1 hover:bg-[#F4EFE3]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[130px] text-center font-display text-base font-semibold text-[#1F1C1B]">
                {currentMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="rounded p-1 hover:bg-[#F4EFE3]"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {view === 'calendar' ? (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-b border-[#E8E0CC] bg-[#F4EFE3]/70">
              {WEEKDAYS.map((day) => (
                <div key={day} className="px-3 py-2 text-center text-xs font-medium text-[#5A524C]">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#EDE7D8]">
              {calendarCells.map((cell, idx) => (
                <div
                  key={cell.iso || `empty-${idx}`}
                  className={`min-h-[108px] p-2 ${
                    cell.iso === today ? 'bg-[#FAF4E8]/60' : cell.iso ? 'bg-[#FFFFFF]' : 'bg-[#FBF8F1]'
                  }`}
                >
                  {cell.day && (
                    <>
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            cell.iso === today ? 'font-semibold text-[#5C1A24]' : 'text-[#6B635E]'
                          }`}
                        >
                          {cell.day}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCreate(cell.iso || undefined)}
                          className="text-[10px] text-[#8C827B] hover:text-[#5C1A24]"
                          title="Schedule hearing on this date"
                        >
                          +
                        </button>
                      </div>
                      <div className="mt-1.5 space-y-1">
                        {cell.items.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => openEdit(h)}
                            className="block w-full truncate rounded border border-[#D8CEB5] bg-[#F4E9EB]/80 px-1.5 py-1 text-left text-[11px] font-medium text-[#421119] hover:bg-[#F4E9EB]"
                          >
                            {h.time} {h.title}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No hearings found"
          description="Schedule a court appearance, conference, or mediation session to populate the docket."
          actionLabel="Schedule Hearing"
          onAction={() => openCreate()}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Hearing &amp; Matter</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Court / Venue</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((h) => (
                <tr key={h.id} className="hover:bg-[#FAF7F0]">
                  <td className="px-4 py-3 font-mono text-xs text-[#421119] tabular-nums whitespace-nowrap">
                    <div>{formatDate(h.date)}</div>
                    <div className="text-[#6B635E]">{h.time}</div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#1F1C1B]">{h.title}</p>
                    <p className="text-xs text-[#6B635E]">{caseLabel(h.caseId)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">{h.hearingType}</td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">
                    <div>{h.courtVenue || '—'}</div>
                    <div className="text-[#6B635E]">{h.courtroom || h.judge || ''}</div>
                  </td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(h.status)}`}>
                    {h.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => openEdit(h)} className={btnGhostClass}>
                        Details
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(h)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Hearing Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Hearing Record' : 'Schedule Court Hearing'}
        subtitle="Record venue, room, presiding official, and preparation notes."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="hrg-title">Hearing Title *</label>
              <input
                id="hrg-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="hrg-case">Associated Case *</label>
              <select
                id="hrg-case"
                required
                value={form.caseId}
                onChange={(e) => setForm({ ...form, caseId: e.target.value })}
                className={inputClass}
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseNumber} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-date">Date *</label>
              <input
                id="hrg-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-time">Time</label>
              <input
                id="hrg-time"
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-type">Hearing Type</label>
              <input
                id="hrg-type"
                value={form.hearingType}
                onChange={(e) => setForm({ ...form, hearingType: e.target.value })}
                placeholder="Motion Hearing, Mediation..."
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-status">Status</label>
              <select
                id="hrg-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Hearing['status'] })}
                className={inputClass}
              >
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
                <option value="Adjourned">Adjourned</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-venue">Court / Venue</label>
              <input
                id="hrg-venue"
                value={form.courtVenue}
                onChange={(e) => setForm({ ...form, courtVenue: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="hrg-room">Courtroom / Suite</label>
              <input
                id="hrg-room"
                value={form.courtroom}
                onChange={(e) => setForm({ ...form, courtroom: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="hrg-judge">Presiding Judge / Mediator</label>
              <input
                id="hrg-judge"
                value={form.judge}
                onChange={(e) => setForm({ ...form, judge: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="hrg-notes">Preparation Notes</label>
              <textarea
                id="hrg-notes"
                rows={3}
                value={form.preparationNotes}
                onChange={(e) => setForm({ ...form, preparationNotes: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Schedule Hearing'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Remove hearing from docket?"
        message={`This permanently removes "${confirmDelete?.title}" scheduled for ${confirmDelete ? formatDate(confirmDelete.date) : ''}.`}
        confirmLabel="Remove"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
