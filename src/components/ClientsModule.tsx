import React, { useMemo, useState } from 'react';
import { Download, Plus, Search } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { Client, User } from '../types.ts';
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

interface ClientsModuleProps {
  clients: Client[];
  user: User;
  onRefresh: () => Promise<void>;
}

const BLANK_FORM = {
  name: '',
  clientType: 'Individual' as 'Individual' | 'Organization',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  preferredContact: 'Email' as 'Email' | 'Phone' | 'Mail' | 'In-Person',
  status: 'Active' as 'Active' | 'Prospective' | 'Archived',
  notes: '',
};

export function ClientsModule({ clients, user, onRefresh }: ClientsModuleProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'createdAt' | 'cases'>('name');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState<Client | null>(null);
  const [intType, setIntType] = useState<'Call' | 'Email' | 'Meeting' | 'Letter' | 'Note'>('Call');
  const [intSummary, setIntSummary] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<Client | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const canDelete = user.role === 'Administrator' || user.role === 'Lawyer';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...clients]
      .filter((c) => {
        if (typeFilter !== 'All' && c.clientType !== typeFilter) return false;
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.contactPerson.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'createdAt') return b.createdAt.localeCompare(a.createdAt);
        if (sortBy === 'cases') return (b.caseCount || 0) - (a.caseCount || 0);
        return a.name.localeCompare(b.name);
      });
  }, [clients, search, typeFilter, statusFilter, sortBy]);

  function openCreate() {
    setEditing(null);
    setForm(BLANK_FORM);
    setModalOpen(true);
  }

  function openEdit(c: Client) {
    setEditing(c);
    setForm({
      name: c.name,
      clientType: c.clientType,
      contactPerson: c.contactPerson,
      email: c.email,
      phone: c.phone,
      address: c.address,
      preferredContact: c.preferredContact,
      status: c.status,
      notes: c.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await apiRequest(`/clients/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Updated profile for ${form.name}.` });
      } else {
        await apiRequest('/clients', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: `Created client profile for ${form.name}.` });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddInteraction(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !intSummary.trim()) return;
    setNotice(null);
    try {
      await apiRequest(`/clients/${selected.id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({ type: intType, summary: intSummary.trim() }),
      });
      setIntSummary('');
      await onRefresh();
      const updatedList = await apiRequest<Client[]>('/clients');
      const fresh = updatedList.find((c) => c.id === selected.id) || null;
      setSelected(fresh);
      setNotice({ tone: 'success', message: 'Interaction logged to client history.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Could not log interaction.' });
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setNotice(null);
    try {
      await apiRequest(`/clients/${confirmDelete.id}`, { method: 'DELETE' });
      setNotice({ tone: 'success', message: `Removed client ${confirmDelete.name}.` });
      if (selected?.id === confirmDelete.id) setSelected(null);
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
        title="Client Management"
        subtitle={`${clients.length} total individual and organization client profiles`}
        actions={
          <>
            <button
              type="button"
              onClick={() => downloadAuthenticatedFile('/exports/clients?format=csv', 'clients.csv')}
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              New Client
            </button>
          </>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      {/* Filter Bar */}
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8C827B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, contact, or email..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="md:col-span-2">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={inputClass}>
            <option value="All">All types</option>
            <option value="Individual">Individual</option>
            <option value="Organization">Organization</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Prospective">Prospective</option>
            <option value="Archived">Archived</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'createdAt' | 'cases')}
            className={inputClass}
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="createdAt">Sort: Recently Added</option>
            <option value="cases">Sort: Most Matters</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching clients"
          description="Adjust your search filters or create a new client profile to begin tracking matters."
          actionLabel="Add Client"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Preferred</th>
                <th className="px-4 py-3 text-right">Matters</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF7F0] transition-colors">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="font-medium text-[#1F1C1B] hover:text-[#5C1A24] text-left"
                    >
                      {c.name}
                    </button>
                    <p className="text-xs text-[#6B635E]">{c.email || 'No email listed'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">{c.clientType}</td>
                  <td className="px-4 py-3 text-xs text-[#3E3936]">
                    <div>{c.contactPerson}</div>
                    <div className="font-mono text-[#6B635E] tabular-nums">{c.phone || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#6B635E]">{c.preferredContact}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#1F1C1B] tabular-nums">
                    {c.caseCount ?? 0}
                  </td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(c.status)}`}>
                    {c.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => setSelected(c)} className={btnGhostClass}>
                        History
                      </button>
                      <button type="button" onClick={() => openEdit(c)} className={btnGhostClass}>
                        Edit
                      </button>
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

      {/* Create / Edit Client Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Client Profile' : 'New Client Profile'}
        subtitle="Record individual or organizational contact and communication details."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cli-name">
                Client / Organization Name *
              </label>
              <input
                id="cli-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-type">Client Type</label>
              <select
                id="cli-type"
                value={form.clientType}
                onChange={(e) => setForm({ ...form, clientType: e.target.value as 'Individual' | 'Organization' })}
                className={inputClass}
              >
                <option value="Individual">Individual</option>
                <option value="Organization">Organization</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-contact">Primary Contact Person</label>
              <input
                id="cli-contact"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-email">Email Address</label>
              <input
                id="cli-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-phone">Phone Number</label>
              <input
                id="cli-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cli-address">Mailing Address</label>
              <input
                id="cli-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-pref">Preferred Communication</label>
              <select
                id="cli-pref"
                value={form.preferredContact}
                onChange={(e) =>
                  setForm({
                    ...form,
                    preferredContact: e.target.value as 'Email' | 'Phone' | 'Mail' | 'In-Person',
                  })
                }
                className={inputClass}
              >
                <option value="Email">Email</option>
                <option value="Phone">Phone</option>
                <option value="Mail">Mail</option>
                <option value="In-Person">In-Person</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="cli-status">Status</label>
              <select
                id="cli-status"
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as 'Active' | 'Prospective' | 'Archived',
                  })
                }
                className={inputClass}
              >
                <option value="Active">Active</option>
                <option value="Prospective">Prospective</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="cli-notes">Administrative Notes</label>
              <textarea
                id="cli-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Client'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Client Detail & Interaction History Modal */}
      <Modal
        open={Boolean(selected)}
        title={selected?.name || ''}
        subtitle={
          selected
            ? `${selected.clientType} · ${selected.status} · Preferred: ${selected.preferredContact}`
            : ''
        }
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-md border border-[#E8E0CC] bg-[#FFFFFF] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#8C827B]">Primary Contact</p>
                <p className="mt-0.5 font-medium text-[#1F1C1B]">{selected.contactPerson}</p>
              </div>
              <div>
                <p className="text-[#8C827B]">Email &amp; Phone</p>
                <p className="mt-0.5 text-[#1F1C1B]">
                  {selected.email || '—'} · {selected.phone || '—'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[#8C827B]">Address</p>
                <p className="mt-0.5 text-[#1F1C1B]">{selected.address || 'Not recorded'}</p>
              </div>
              {selected.notes && (
                <div className="sm:col-span-2 border-t border-[#EDE7D8] pt-3">
                  <p className="text-[#8C827B]">Notes</p>
                  <p className="mt-0.5 text-[#3E3936] leading-relaxed">{selected.notes}</p>
                </div>
              )}
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-[#1F1C1B]">
                Associated Cases ({selected.associatedCases?.length || 0})
              </h3>
              {selected.associatedCases && selected.associatedCases.length > 0 ? (
                <div className="mt-2 divide-y divide-[#EDE7D8] rounded-md border border-[#E8E0CC] bg-[#FFFFFF]">
                  {selected.associatedCases.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-mono text-[#5C1A24]">{c.caseNumber}</span>
                        <span className="mx-2 text-[#C6A46E]">·</span>
                        <span className="font-medium text-[#1F1C1B]">{c.title}</span>
                      </div>
                      <span className={statusTextColor(c.status)}>{c.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-[#6B635E]">No cases currently linked to this client.</p>
              )}
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-[#1F1C1B]">
                Interaction History
              </h3>
              <form onSubmit={handleAddInteraction} className="mt-2 flex flex-col gap-2 sm:flex-row">
                <select
                  value={intType}
                  onChange={(e) => setIntType(e.target.value as typeof intType)}
                  className={`${inputClass} sm:w-32`}
                >
                  <option value="Call">Call</option>
                  <option value="Email">Email</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Letter">Letter</option>
                  <option value="Note">Note</option>
                </select>
                <input
                  value={intSummary}
                  onChange={(e) => setIntSummary(e.target.value)}
                  placeholder="Log summary of client communication..."
                  className={`${inputClass} flex-1`}
                />
                <button type="submit" className={btnPrimaryClass}>
                  Log
                </button>
              </form>

              <div className="mt-3 divide-y divide-[#EDE7D8] rounded-md border border-[#E8E0CC] bg-[#FFFFFF]">
                {selected.interactions.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-[#6B635E]">No interactions logged yet.</p>
                ) : (
                  selected.interactions.map((i) => (
                    <div key={i.id} className="px-4 py-3 text-xs">
                      <div className="flex items-center justify-between text-[#6B635E]">
                        <span className="font-medium text-[#421119]">
                          {i.type} · {i.authorName}
                        </span>
                        <span className="font-mono tabular-nums">{formatDate(i.date)}</span>
                      </div>
                      <p className="mt-1 text-[#1F1C1B] leading-relaxed">{i.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete client profile?"
        message={`This permanently removes ${confirmDelete?.name}. Clients with linked cases cannot be deleted.`}
        confirmLabel="Delete Client"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
