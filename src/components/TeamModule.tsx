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
                  </p>
                  <p className="text-[10px] text-[#6B635E]">Billable</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EDE7D8] pt-3 text-xs">
              <span className="font-mono text-[#6B635E] tabular-nums">
                {formatCurrency(member.hourlyRate, settings.currency)}/hr
              </span>
              {isAdmin ? (
                <button type="button" onClick={() => openEdit(member)} className={btnGhostClass}>
                  Manage Role
                </button>
              ) : (
                <span className="text-[#8C827B]">{member.active ? 'Active' : 'Inactive'}</span>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Role Permissions Matrix */}
      <div className="mt-8 rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] overflow-x-auto">
        <div className="border-b border-[#E8E0CC] px-5 py-4">
          <h3 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            Role Permission Summary
          </h3>
        </div>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-[#5A524C]">
            <tr>
              <th className="px-5 py-3">Role</th>
              <th className="px-4 py-3">Clients &amp; Docs</th>
              <th className="px-4 py-3">Cases</th>
              <th className="px-4 py-3">Invoices</th>
              <th className="px-4 py-3">Settings &amp; Backups</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE7D8] text-[#3E3936]">
            <tr>
              <td className="px-5 py-3 font-medium text-[#421119]">Administrator</td>
              <td className="px-4 py-3">Full access</td>
              <td className="px-4 py-3">Full access</td>
              <td className="px-4 py-3">Full access</td>
              <td className="px-4 py-3">Manage, backup &amp; restore</td>
            </tr>
            <tr>
              <td className="px-5 py-3 font-medium text-[#1F1C1B]">Lawyer</td>
              <td className="px-4 py-3">Full access</td>
              <td className="px-4 py-3">Create, edit &amp; close</td>
              <td className="px-4 py-3">Create, pay &amp; delete</td>
              <td className="px-4 py-3">View only</td>
            </tr>
            <tr>
              <td className="px-5 py-3 font-medium text-[#1F1C1B]">Paralegal</td>
              <td className="px-4 py-3">Create &amp; version files</td>
              <td className="px-4 py-3">Create &amp; update</td>
              <td className="px-4 py-3">View only</td>
              <td className="px-4 py-3">View only</td>
            </tr>
            <tr>
              <td className="px-5 py-3 font-medium text-[#1F1C1B]">Office Staff</td>
              <td className="px-4 py-3">Intake &amp; upload</td>
              <td className="px-4 py-3">View &amp; log notes</td>
              <td className="px-4 py-3">Draft &amp; record payments</td>
              <td className="px-4 py-3">View only</td>
            </tr>
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(editing)}
        title={`Manage ${editing?.name || ''}`}
        subtitle="Update role permissions, hourly billing rate, and assigned practice areas."
        onClose={() => setEditing(null)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="tm-role">Role</label>
              <select
                id="tm-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                className={inputClass}
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tm-rate">Hourly Rate ({settings.currency})</label>
              <input
                id="tm-rate"
                type="number"
                min="0"
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="tm-title">Title</label>
              <input
                id="tm-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="tm-phone">Phone</label>
              <input
                id="tm-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <span className={labelClass}>Practice Areas</span>
              <div className="grid grid-cols-2 gap-2 rounded-md border border-[#E8E0CC] bg-[#FFFFFF] p-3">
                {settings.practiceAreas.map((area) => (
                  <label key={area} className="flex items-center gap-2 text-xs text-[#3E3936]">
                    <input
                      type="checkbox"
                      checked={form.practiceAreas.includes(area)}
                      onChange={() => togglePracticeArea(area)}
                      className="accent-[#5C1A24]"
                    />
                    <span>{area}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
