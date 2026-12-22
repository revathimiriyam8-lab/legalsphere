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
