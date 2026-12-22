import React, { useMemo, useState } from 'react';
import { Download, Plus, Search } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type {
  CaseItem,
  CaseStatus,
  Client,
  FirmSettings,
  PriorityLevel,
  User,
} from '../types.ts';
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

interface CasesModuleProps {
  cases: CaseItem[];
  clients: Client[];
  team: User[];
  settings: FirmSettings;
  user: User;
  onRefresh: () => Promise<void>;
}

export function CasesModule({ cases, clients, team, settings, user, onRefresh }: CasesModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CaseItem | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    clientId: '',
    practiceArea: settings.practiceAreas[0] || 'Corporate Law',
    leadLawyerId: user.id,
    teamIds: [user.id] as string[],
    openingDate: new Date().toISOString().slice(0, 10),
    priority: 'Medium' as PriorityLevel,
    status: 'Open' as CaseStatus,
    opposingParty: '',
    opposingCounsel: '',
    courtVenue: '',
  });
  const [saving, setSaving] = useState(false);

  const [selectedCase, setSelectedCase] = useState<CaseItem | null>(null);
  const [tlTitle, setTlTitle] = useState('');
  const [tlDesc, setTlDesc] = useState('');
  const [tlCategory, setTlCategory] = useState<'Note' | 'Status' | 'Document' | 'Hearing' | 'Task' | 'Billing'>('Note');

  const [confirmDelete, setConfirmDelete] = useState<CaseItem | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const canModify = user.role !== 'Office Staff';
  const canDelete = user.role === 'Administrator' || user.role === 'Lawyer';

  const clientName = (id: string) => clients.find((c) => c.id === id)?.name || 'Unknown';
  const memberName = (id: string) => team.find((u) => u.id === id)?.name || 'Unassigned';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (areaFilter !== 'All' && c.practiceArea !== areaFilter) return false;
      if (!q) return true;
      return (
        c.caseNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        clientName(c.clientId).toLowerCase().includes(q) ||
        c.opposingParty.toLowerCase().includes(q)
      );
    });
  }, [cases, search, statusFilter, areaFilter, clients]);

  function openCreate() {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      clientId: clients[0]?.id || '',
      practiceArea: settings.practiceAreas[0] || 'Corporate Law',
      leadLawyerId: team.find((t) => t.role === 'Lawyer')?.id || user.id,
      teamIds: [user.id],
      openingDate: new Date().toISOString().slice(0, 10),
      priority: 'Medium',
      status: 'Open',
      opposingParty: '',
      opposingCounsel: '',
      courtVenue: '',
    });
    setModalOpen(true);
  }

  function openEdit(c: CaseItem) {
    setEditing(c);
    setForm({
      title: c.title,
      description: c.description,
      clientId: c.clientId,
      practiceArea: c.practiceArea,
      leadLawyerId: c.leadLawyerId,
      teamIds: c.teamIds,
      openingDate: c.openingDate,
      priority: c.priority,
      status: c.status,
      opposingParty: c.opposingParty,
      opposingCounsel: c.opposingCounsel,
      courtVenue: c.courtVenue,
    });
    setModalOpen(true);
  }

  function toggleTeamMember(id: string) {
    setForm((prev) => ({
      ...prev,
      teamIds: prev.teamIds.includes(id)
        ? prev.teamIds.filter((t) => t !== id)
        : [...prev.teamIds, id],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await apiRequest(`/cases/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Updated matter ${editing.caseNumber}.` });
      } else {
        const created = await apiRequest<CaseItem>('/cases', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Opened matter ${created.caseNumber}.` });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTimeline(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCase || !tlTitle.trim()) return;
    setNotice(null);
    try {
      await apiRequest(`/cases/${selectedCase.id}/timeline`, {
        method: 'POST',
        body: JSON.stringify({ title: tlTitle.trim(), description: tlDesc.trim(), category: tlCategory }),
      });
      setTlTitle('');
      setTlDesc('');
      await onRefresh();
      const updated = await apiRequest<CaseItem[]>('/cases');
      setSelectedCase(updated.find((c) => c.id === selectedCase.id) || null);
      setNotice({ tone: 'success', message: 'Timeline update added.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Could not update timeline.' });
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setNotice(null);
    try {
      await apiRequest(`/cases/${confirmDelete.id}`, { method: 'DELETE' });
      setNotice({ tone: 'success', message: `Removed matter ${confirmDelete.caseNumber}.` });
      if (selectedCase?.id === confirmDelete.id) setSelectedCase(null);
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Cases & Matters"
        subtitle={`${cases.filter((c) => c.status !== 'Closed').length} active · ${cases.length} total files`}
        actions={
          <>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/cases?format=csv', 'cases.csv')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            {canModify && (
              <button type="button" onClick={openCreate} className={btnPrimaryClass}>
                <Plus className="h-4 w-4" />
                New Matter
              </button>
            )}
          </>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8C827B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by reference number, title, client, or opposing party..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="md:col-span-3">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            <option value="All">All statuses</option>
            <option value="Open">Open</option>
            <option value="Discovery">Discovery</option>
            <option value="In Court">In Court</option>
            <option value="On Hold">On Hold</option>
            <option value="Closed">Closed</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} className={inputClass}>
            <option value="All">All practice areas</option>
            {settings.practiceAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matters found"
          description="Try broadening your filters or open a new case file to start tracking activity."
          actionLabel={canModify ? 'Open New Matter' : undefined}
          onAction={canModify ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Ref #</th>
                <th className="px-4 py-3">Matter &amp; Client</th>
                <th className="px-4 py-3">Practice Area</th>
                <th className="px-4 py-3">Lead Lawyer</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF7F0] transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-[#5C1A24] tabular-nums whitespace-nowrap">
                    {c.caseNumber}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedCase(c)}
                      className="font-medium text-[#1F1C1B] hover:text-[#5C1A24] text-left"
                    >
                      {c.title}
                    </button>
                    <p className="text-xs text-[#6B635E]">
                      {clientName(c.clientId)} · Opened {formatDate(c.openingDate)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">{c.practiceArea}</td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">{memberName(c.leadLawyerId)}</td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(c.priority)}`}>
                    {c.priority}
                  </td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(c.status)}`}>
                    {c.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => setSelectedCase(c)} className={btnGhostClass}>
                        Timeline
                      </button>
                      {canModify && (
                        <button type="button" onClick={() => openEdit(c)} className={btnGhostClass}>
                          Edit
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                        >
                          Delete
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

      {/* Case Form Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Edit Matter ${editing.caseNumber}` : 'Open New Case / Matter'}
        subtitle="Reference numbers are automatically issued using firm numbering settings."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cas-title">Case Title *</label>
              <input
                id="cas-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-client">Client *</label>
              <select
                id="cas-client"
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className={inputClass}
              >
                <option value="">Select client...</option>
                {clients.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-area">Practice Area</label>
              <select
                id="cas-area"
                value={form.practiceArea}
                onChange={(e) => setForm({ ...form, practiceArea: e.target.value })}
                className={inputClass}
              >
                {settings.practiceAreas.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-lead">Lead Lawyer</label>
              <select
                id="cas-lead"
                value={form.leadLawyerId}
                onChange={(e) => setForm({ ...form, leadLawyerId: e.target.value })}
                className={inputClass}
              >
                {team.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-open">Opening Date</label>
              <input
                id="cas-open"
                type="date"
                value={form.openingDate}
                onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-priority">Priority</label>
              <select
                id="cas-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })}
                className={inputClass}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-status">Status</label>
              <select
                id="cas-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CaseStatus })}
                className={inputClass}
              >
                <option value="Open">Open</option>
                <option value="Discovery">Discovery</option>
                <option value="In Court">In Court</option>
                <option value="On Hold">On Hold</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-opp">Opposing Party</label>
              <input
                id="cas-opp"
                value={form.opposingParty}
                onChange={(e) => setForm({ ...form, opposingParty: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cas-oppc">Opposing Counsel</label>
              <input
                id="cas-oppc"
                value={form.opposingCounsel}
                onChange={(e) => setForm({ ...form, opposingCounsel: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cas-venue">Court / Forum / Venue</label>
              <input
                id="cas-venue"
                value={form.courtVenue}
                onChange={(e) => setForm({ ...form, courtVenue: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cas-desc">Matter Description</label>
              <textarea
                id="cas-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <span className={labelClass}>Assigned Team</span>
              <div className="grid grid-cols-2 gap-2 rounded-md border border-[#E8E0CC] bg-[#FFFFFF] p-3 sm:grid-cols-3">
                {team.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-xs text-[#3E3936]">
                    <input
                      type="checkbox"
                      checked={form.teamIds.includes(u.id) || form.leadLawyerId === u.id}
                      onChange={() => toggleTeamMember(u.id)}
                      disabled={form.leadLawyerId === u.id}
                      className="accent-[#5C1A24]"
                    />
                    <span className="truncate">{u.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Open Matter'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Case Detail & Activity Timeline */}
      <Modal
        open={Boolean(selectedCase)}
        title={selectedCase ? `${selectedCase.caseNumber} · ${selectedCase.title}` : ''}
        subtitle={
          selectedCase
            ? `${clientName(selectedCase.clientId)} · ${selectedCase.practiceArea} · ${selectedCase.status}`
            : ''
        }
        onClose={() => setSelectedCase(null)}
        maxWidth="max-w-2xl"
      >
        {selectedCase && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 rounded-md border border-[#E8E0CC] bg-[#FFFFFF] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#8C827B]">Lead Lawyer</p>
                <p className="mt-0.5 font-medium text-[#1F1C1B]">{memberName(selectedCase.leadLawyerId)}</p>
              </div>
              <div>
                <p className="text-[#8C827B]">Court / Venue</p>
                <p className="mt-0.5 font-medium text-[#1F1C1B]">{selectedCase.courtVenue || '—'}</p>
              </div>
              <div>
                <p className="text-[#8C827B]">Opposing Party</p>
                <p className="mt-0.5 text-[#1F1C1B]">{selectedCase.opposingParty}</p>
              </div>
              <div>
                <p className="text-[#8C827B]">Opposing Counsel</p>
                <p className="mt-0.5 text-[#1F1C1B]">{selectedCase.opposingCounsel}</p>
              </div>
              <div className="sm:col-span-2 border-t border-[#EDE7D8] pt-3">
                <p className="text-[#8C827B]">Description</p>
                <p className="mt-0.5 text-[#3E3936] leading-relaxed">{selectedCase.description || 'No description added.'}</p>
              </div>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-[#1F1C1B]">
                Activity Timeline
              </h3>
              <form onSubmit={handleAddTimeline} className="mt-2 space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={tlCategory}
                    onChange={(e) => setTlCategory(e.target.value as typeof tlCategory)}
                    className={`${inputClass} sm:w-32`}
                  >
                    <option value="Note">Note</option>
                    <option value="Status">Status</option>
                    <option value="Document">Document</option>
                    <option value="Hearing">Hearing</option>
                    <option value="Task">Task</option>
                    <option value="Billing">Billing</option>
                  </select>
                  <input
                    value={tlTitle}
                    onChange={(e) => setTlTitle(e.target.value)}
                    placeholder="Event title..."
                    className={`${inputClass} flex-1`}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={tlDesc}
                    onChange={(e) => setTlDesc(e.target.value)}
                    placeholder="Optional details..."
                    className={`${inputClass} flex-1`}
                  />
                  <button type="submit" className={btnPrimaryClass}>
                    Add Entry
                  </button>
                </div>
              </form>

              <div className="mt-4 divide-y divide-[#EDE7D8] rounded-md border border-[#E8E0CC] bg-[#FFFFFF]">
                {selectedCase.timeline.map((ev) => (
                  <div key={ev.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#1F1C1B]">{ev.title}</span>
                      <span className="font-mono text-[#8C827B] tabular-nums">
                        {formatDate(ev.date)}
                      </span>
                    </div>
                    <p className="mt-1 text-[#3E3936]">{ev.description}</p>
                    <p className="mt-1 text-[11px] text-[#8C827B]">
                      {ev.category} · Logged by {ev.actorName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete case file?"
        message={`This permanently removes ${confirmDelete?.caseNumber} (${confirmDelete?.title}) from the registry.`}
        confirmLabel="Delete Case"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
