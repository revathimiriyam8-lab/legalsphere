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
