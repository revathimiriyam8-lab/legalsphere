import React, { useState } from 'react';
import { Download, Plus, Upload, X } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { FirmSettings, User } from '../types.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  NoticeBanner,
  SectionHeader,
} from './ui.tsx';

interface SettingsModuleProps {
  settings: FirmSettings;
  user: User;
  onRefresh: () => Promise<void>;
}

export function SettingsModule({ settings, user, onRefresh }: SettingsModuleProps) {
  const isAdmin = user.role === 'Administrator';
  const [form, setForm] = useState<FirmSettings>(settings);
  const [newArea, setNewArea] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success' | 'info'; message: string } | null>(null);

  function addPracticeArea() {
    const trimmed = newArea.trim();
    if (!trimmed || form.practiceAreas.includes(trimmed)) return;
    setForm((prev) => ({ ...prev, practiceAreas: [...prev.practiceAreas, trimmed] }));
    setNewArea('');
  }

  function removePracticeArea(area: string) {
    if (form.practiceAreas.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      practiceAreas: prev.practiceAreas.filter((a) => a !== area),
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await onRefresh();
      setNotice({ tone: 'success', message: 'Firm settings saved.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await apiRequest('/settings/restore', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      await onRefresh();
      setNotice({ tone: 'success', message: 'Backup archive restored successfully.' });
    } catch (err) {
      setNotice({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Invalid backup JSON file.',
      });
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div>
      <SectionHeader
        title="Firm Settings"
        subtitle={
          isAdmin
            ? 'Configure firm profile, practice areas, billing rates, case numbering, and JSON backups'
            : 'Read-only view (changes require Administrator role)'
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Firm Profile */}
        <section className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">Firm Profile</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="set-name">Firm Name</label>
              <input
                id="set-name"
                disabled={!isAdmin}
                value={form.firmName}
                onChange={(e) => setForm({ ...form, firmName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-email">Office Email</label>
              <input
                id="set-email"
                type="email"
                disabled={!isAdmin}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-phone">Phone</label>
              <input
                id="set-phone"
                disabled={!isAdmin}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-taxid">Tax / Registration ID</label>
              <input
                id="set-taxid"
                disabled={!isAdmin}
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                className={inputClass}
              />
            </div>
