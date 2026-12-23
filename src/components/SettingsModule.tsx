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
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="set-addr">Street Address</label>
              <input
                id="set-addr"
                disabled={!isAdmin}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Case & Invoice Numbering */}
        <section className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            Numbering &amp; Billing Rates
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelClass} htmlFor="set-cpref">Case Prefix</label>
              <input
                id="set-cpref"
                disabled={!isAdmin}
                value={form.caseNumberPrefix}
                onChange={(e) => setForm({ ...form, caseNumberPrefix: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-cseq">Next Case #</label>
              <input
                id="set-cseq"
                type="number"
                min="1"
                disabled={!isAdmin}
                value={form.caseNumberNextSeq}
                onChange={(e) => setForm({ ...form, caseNumberNextSeq: Number(e.target.value) })}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-ipref">Invoice Prefix</label>
              <input
                id="set-ipref"
                disabled={!isAdmin}
                value={form.invoicePrefix}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-iseq">Next Invoice #</label>
              <input
                id="set-iseq"
                type="number"
                min="1"
                disabled={!isAdmin}
                value={form.invoiceNextSeq}
                onChange={(e) => setForm({ ...form, invoiceNextSeq: Number(e.target.value) })}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-rate-admin">Administrator Rate</label>
              <input
                id="set-rate-admin"
                type="number"
                min="0"
                disabled={!isAdmin}
                value={form.roleRates.Administrator}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roleRates: { ...form.roleRates, Administrator: Number(e.target.value) },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-rate-law">Lawyer Rate</label>
              <input
                id="set-rate-law"
                type="number"
                min="0"
                disabled={!isAdmin}
                value={form.roleRates.Lawyer}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roleRates: { ...form.roleRates, Lawyer: Number(e.target.value) },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-rate-para">Paralegal Rate</label>
              <input
                id="set-rate-para"
                type="number"
                min="0"
                disabled={!isAdmin}
                value={form.roleRates.Paralegal}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roleRates: { ...form.roleRates, Paralegal: Number(e.target.value) },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="set-terms">Payment Terms (Days)</label>
              <input
                id="set-terms"
                type="number"
                min="1"
                disabled={!isAdmin}
                value={form.paymentTermsDays}
                onChange={(e) => setForm({ ...form, paymentTermsDays: Number(e.target.value) })}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Practice Areas */}
        <section className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">Practice Areas</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {form.practiceAreas.map((area) => (
              <span
                key={area}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CEB5] bg-[#F4EFE3] px-3 py-1.5 text-xs font-medium text-[#1F1C1B]"
              >
                {area}
                {isAdmin && form.practiceAreas.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePracticeArea(area)}
                    aria-label={`Remove ${area}`}
                    className="text-[#6B635E] hover:text-[#8B2028]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          {isAdmin && (
            <div className="mt-4 flex max-w-md gap-2">
              <input
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                placeholder="Add new practice area..."
                className={inputClass}
              />
              <button type="button" onClick={addPracticeArea} className={btnSecondaryClass}>
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
          )}
        </section>

        {isAdmin && (
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>

      {/* Backup & Restore */}
      {isAdmin && (
        <section className="mt-6 rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            JSON Backup &amp; Restore
          </h2>
          <p className="mt-1 text-xs text-[#6B635E]">
            Download a complete snapshot of clients, cases, documents metadata, hearings, tasks, time entries, invoices, and settings.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                downloadAuthenticatedFile('/settings/backup', 'legalsphere_backup.json')
              }
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Download Backup JSON
            </button>

            <label className={`${btnSecondaryClass} cursor-pointer`}>
              <Upload className="h-4 w-4" />
              Restore From Backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                className="sr-only"
              />
            </label>
          </div>
        </section>
      )}
    </div>
  );
}
