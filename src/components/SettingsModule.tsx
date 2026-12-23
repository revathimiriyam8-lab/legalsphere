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
