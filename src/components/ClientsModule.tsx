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
