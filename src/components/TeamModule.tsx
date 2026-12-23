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
