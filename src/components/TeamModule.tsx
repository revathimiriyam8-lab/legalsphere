import React, { useState } from 'react';
import { apiRequest } from '../api.ts';
import type { FirmSettings, User, UserRole } from '../types.ts';
import {
  btnGhostClass,
  btnPrimaryClass,
  btnSecondaryClass,
  formatCurrency,
  inputClass,
  labelClass,
  Modal,
  NoticeBanner,
  SectionHeader,
} from './ui.tsx';

interface TeamModuleProps {
  team: User[];
  settings: FirmSettings;
  user: User;
  onRefresh: () => Promise<void>;
}

const ALL_ROLES: UserRole[] = ['Administrator', 'Lawyer', 'Paralegal', 'Office Staff'];

export function TeamModule({ team, settings, user, onRefresh }: TeamModuleProps) {
  const isAdmin = user.role === 'Administrator';
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState({
    role: 'Lawyer' as UserRole,
    title: '',
    phone: '',
    hourlyRate: '350',
    practiceAreas: [] as string[],
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  function openEdit(member: User) {
    setEditing(member);
    setForm({
      role: member.role,
      title: member.title,
      phone: member.phone,
      hourlyRate: String(member.hourlyRate),
      practiceAreas: [...member.practiceAreas],
      active: member.active,
    });
  }

  function togglePracticeArea(area: string) {
    setForm((prev) => ({
      ...prev,
      practiceAreas: prev.practiceAreas.includes(area)
        ? prev.practiceAreas.filter((a) => a !== area)
        : [...prev.practiceAreas, area],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest(`/team/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          role: form.role,
          title: form.title,
          phone: form.phone,
          hourlyRate: Number(form.hourlyRate),
          practiceAreas: form.practiceAreas,
          active: form.active,
        }),
      });
      setEditing(null);
      await onRefresh();
      setNotice({ tone: 'success', message: `Updated profile for ${editing.name}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Legal Team & Workload"
        subtitle="Staff profiles, practice areas, matter allocation, and role permissions"
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {team.map((member) => (
          <article
            key={member.id}
            className="flex flex-col justify-between rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6"
          >
            <div>
              <div className="flex items-start gap-4">
                {member.avatarUrl ? (
                  <img
                    src={member.avatarUrl}
                    alt={member.name}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-md border border-[#D8CEB5] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#D8CEB5] bg-[#421119] font-display text-xl font-semibold text-[#FBF8F1]">
                    {member.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-semibold text-[#1F1C1B] truncate">
                    {member.name}
                  </h2>
                  <p className="text-xs text-[#5C1A24] font-medium">{member.role}</p>
                  <p className="mt-0.5 text-xs text-[#6B635E] truncate">{member.title}</p>
                </div>
              </div>

              <div className="mt-4 border-t border-[#EDE7D8] pt-3 text-xs text-[#3E3936]">
                <p className="truncate">{member.email}</p>
                <p className="mt-0.5 text-[#6B635E]">
                  {member.practiceAreas.join(' · ') || 'General Operations'}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-md border border-[#EDE7D8] bg-[#FBF8F1] px-3 py-2.5 text-center">
                <div>
                  <p className="font-mono text-sm font-medium text-[#1F1C1B] tabular-nums">
                    {member.assignedCases ?? 0}
                  </p>
                  <p className="text-[10px] text-[#6B635E]">Matters</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-medium text-[#1F1C1B] tabular-nums">
                    {member.openTasks ?? 0}
                  </p>
                  <p className="text-[10px] text-[#6B635E]">Tasks</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-medium text-[#1F1C1B] tabular-nums">
                    {member.billableHours ?? 0}h
