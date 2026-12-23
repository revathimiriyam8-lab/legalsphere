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

  return (
    <div>
      <SectionHeader
        title="Tasks & Deadlines"
        subtitle={
          overdueCount > 0
            ? `${overdueCount} overdue deadline${overdueCount === 1 ? '' : 's'} require attention`
            : 'All active deadlines are currently on schedule'
        }
        actions={
          <button type="button" onClick={openCreate} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            New Task
          </button>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#E8E0CC] bg-[#F4EFE3] p-1">
          {(
            [
              ['active', 'Active Tasks'],
              ['calendar', 'Deadline Calendar'],
              ['history', 'Completion History'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === key ? 'bg-[#FFFFFF] text-[#421119] shadow-sm' : 'text-[#6B635E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className={`${inputClass} w-52`}
        >
          <option value="All">All team members</option>
          {team.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={tab === 'history' ? 'No completed tasks yet' : 'No open tasks'}
          description="Create tasks linked to clients or cases to keep deadlines visible across the firm."
          actionLabel="Create Task"
          onAction={openCreate}
        />
      ) : tab === 'calendar' ? (
        <div className="space-y-4">
          {groupedByDueDate.map(([date, list]) => {
            const isOverdue = date < today;
            return (
              <div key={date} className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] overflow-hidden">
                <div
                  className={`flex items-center justify-between border-b border-[#EDE7D8] px-4 py-2.5 text-xs font-medium ${
                    isOverdue ? 'bg-[#FBF2F3] text-[#8B2028]' : 'bg-[#F4EFE3]/60 text-[#3E3936]'
                  }`}
                >
                  <span className="font-mono tabular-nums">{formatDate(date)}</span>
                  <span>{isOverdue ? 'Overdue' : date === today ? 'Due Today' : `${list.length} due`}</span>
                </div>
                <div className="divide-y divide-[#EDE7D8]">
                  {list.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1F1C1B] truncate">{t.title}</p>
                        <p className="text-xs text-[#6B635E]">
                          {caseRef(t.caseId)} · {memberName(t.assigneeId)} · {t.priority}
                        </p>
                      </div>
                      <button type="button" onClick={() => toggleComplete(t)} className={btnGhostClass}>
                        <Check className="h-3.5 w-3.5" />
                        Complete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Matter / Client</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">{tab === 'history' ? 'Completed' : 'Due Date'}</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((t) => {
                const isOverdue =
                  (t.status === 'Pending' || t.status === 'In Progress') && t.dueDate < today;
                return (
                  <tr key={t.id} className="hover:bg-[#FAF7F0]">
                    <td className="px-4 py-3">
                      <p className={`font-medium ${t.status === 'Completed' ? 'line-through text-[#6B635E]' : 'text-[#1F1C1B]'}`}>
                        {t.title}
                      </p>
                      {t.description && (
                        <p className="text-xs text-[#6B635E] truncate max-w-xs">{t.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E3936]">
                      <span className="font-mono">{caseRef(t.caseId)}</span>
                      {t.clientId && <div className="text-[#6B635E]">{clientName(t.clientId)}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E3936]">{memberName(t.assigneeId)}</td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(t.priority)}`}>
                      {t.priority}
                    </td>
                    <td
                      className={`px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap ${
                        isOverdue ? 'font-semibold text-[#8B2028]' : 'text-[#3E3936]'
                      }`}
                    >
                      {tab === 'history' ? (
                        <div>
                          <div>{formatDate(t.completedAt || t.dueDate)}</div>
                          {t.completedBy && <div className="font-sans text-[11px] text-[#6B635E]">{t.completedBy}</div>}
                        </div>
                      ) : (
                        <>
                          {formatDate(t.dueDate)}
                          {isOverdue && <span className="ml-1.5 font-sans font-medium">Overdue</span>}
                        </>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusTextColor(t.status)}`}>
                      {t.status}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => toggleComplete(t)} className={btnGhostClass}>
                          {t.status === 'Completed' ? 'Reopen' : 'Done'}
                        </button>
                        <button type="button" onClick={() => openEdit(t)} className={btnGhostClass}>
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(t)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Task' : 'Create Task / Deadline'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="tsk-title">Task Title *</label>
            <input
              id="tsk-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="tsk-case">Related Case</label>
              <select
                id="tsk-case"
                value={form.caseId}
                onChange={(e) => setForm({ ...form, caseId: e.target.value })}
                className={inputClass}
              >
                <option value="">None</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseNumber} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tsk-client">Related Client</label>
              <select
                id="tsk-client"
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className={inputClass}
              >
                <option value="">None</option>
                {clients.map((cl) => (
                  <option key={cl.id} value={cl.id}>{cl.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tsk-assignee">Assign To</label>
              <select
                id="tsk-assignee"
                value={form.assigneeId}
                onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                className={inputClass}
              >
                {team.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tsk-due">Due Date *</label>
              <input
                id="tsk-due"
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="tsk-prio">Priority</label>
              <select
                id="tsk-prio"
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
              <label className={labelClass} htmlFor="tsk-status">Status</label>
              <select
                id="tsk-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className={inputClass}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="tsk-desc">Description</label>
            <textarea
              id="tsk-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete task?"
        message={`This permanently removes "${confirmDelete?.title}".`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
