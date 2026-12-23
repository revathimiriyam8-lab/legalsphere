import React, { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { apiRequest } from '../api.ts';
import type { CaseItem, Client, PriorityLevel, TaskItem, TaskStatus, User } from '../types.ts';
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

interface TasksModuleProps {
  tasks: TaskItem[];
  cases: CaseItem[];
  clients: Client[];
  team: User[];
  user: User;
  onRefresh: () => Promise<void>;
}

export function TasksModule({ tasks, cases, clients, team, user, onRefresh }: TasksModuleProps) {
  const [tab, setTab] = useState<'active' | 'calendar' | 'history'>('active');
  const [assigneeFilter, setAssigneeFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    caseId: '',
    clientId: '',
    assigneeId: user.id,
    priority: 'Medium' as PriorityLevel,
    dueDate: new Date().toISOString().slice(0, 10),
    status: 'Pending' as TaskStatus,
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<TaskItem | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const memberName = (id: string) => team.find((u) => u.id === id)?.name || 'Unassigned';
  const caseRef = (id?: string) => cases.find((c) => c.id === id)?.caseNumber || '—';
  const clientName = (id?: string) => clients.find((c) => c.id === id)?.name || '';

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (assigneeFilter !== 'All' && t.assigneeId !== assigneeFilter) return false;
      if (tab === 'history') return t.status === 'Completed' || t.status === 'Cancelled';
      return t.status === 'Pending' || t.status === 'In Progress';
    });
  }, [tasks, tab, assigneeFilter]);

  const overdueCount = tasks.filter(
    (t) => (t.status === 'Pending' || t.status === 'In Progress') && t.dueDate < today
  ).length;

  const groupedByDueDate = useMemo(() => {
    const groups = new Map<string, TaskItem[]>();
    for (const t of filtered) {
      const list = groups.get(t.dueDate) || [];
      list.push(t);
      groups.set(t.dueDate, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  function openCreate() {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      caseId: cases[0]?.id || '',
      clientId: '',
      assigneeId: user.id,
      priority: 'Medium',
      dueDate: today,
      status: 'Pending',
    });
    setModalOpen(true);
  }

  function openEdit(t: TaskItem) {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description,
      caseId: t.caseId || '',
      clientId: t.clientId || '',
      assigneeId: t.assigneeId,
      priority: t.priority,
      dueDate: t.dueDate,
      status: t.status,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await apiRequest(`/tasks/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: 'Task updated.' });
      } else {
        await apiRequest('/tasks', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice({ tone: 'success', message: 'Task added to deadline schedule.' });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(t: TaskItem) {
    const nextStatus: TaskStatus = t.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      await apiRequest(`/tasks/${t.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      await onRefresh();
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await apiRequest(`/tasks/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      await onRefresh();
      setNotice({ tone: 'success', message: 'Task deleted.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }
