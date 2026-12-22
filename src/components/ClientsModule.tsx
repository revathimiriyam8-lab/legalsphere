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
