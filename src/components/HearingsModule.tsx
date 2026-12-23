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
