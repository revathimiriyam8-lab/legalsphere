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
