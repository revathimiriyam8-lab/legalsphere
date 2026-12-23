import React, { useMemo, useState } from 'react';
import { Download, Search, Upload } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { CaseItem, DocumentCategory, DocumentItem, User } from '../types.ts';
import {
  btnGhostClass,
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  formatBytes,
  formatDate,
  inputClass,
  labelClass,
  Modal,
  NoticeBanner,
  SectionHeader,
} from './ui.tsx';

interface DocumentsModuleProps {
  documents: DocumentItem[];
  cases: CaseItem[];
  user: User;
  onRefresh: () => Promise<void>;
}

const CATEGORIES: DocumentCategory[] = [
  'Contracts',
  'Evidence',
  'Correspondence',
  'Pleadings',
  'Other',
];

export function DocumentsModule({ documents, cases, user, onRefresh }: DocumentsModuleProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [caseFilter, setCaseFilter] = useState('All');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Contracts');
  const [caseId, setCaseId] = useState('');
  const [docDate, setDocDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [versionDoc, setVersionDoc] = useState<DocumentItem | null>(null);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionNotes, setVersionNotes] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<DocumentItem | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; message: string } | null>(null);

  const canDelete = user.role !== 'Office Staff';
  const caseLabel = (id: string) => {
    const c = cases.find((x) => x.id === id);
    return c ? `${c.caseNumber} · ${c.title}` : 'Unlinked';
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (catFilter !== 'All' && d.category !== catFilter) return false;
      if (caseFilter !== 'All' && d.caseId !== caseFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        caseLabel(d.caseId).toLowerCase().includes(q)
      );
    });
  }, [documents, search, catFilter, caseFilter, cases]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setNotice({ tone: 'error', message: 'Please choose a file to upload.' });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title);
      fd.append('category', category);
      fd.append('caseId', caseId || cases[0]?.id || '');
      fd.append('documentDate', docDate);
      fd.append('description', description);
      fd.append('notes', notes);
      await apiRequest('/documents', { method: 'POST', body: fd });
      setUploadOpen(false);
      setTitle('');
      setDescription('');
      setNotes('');
      setFile(null);
      await onRefresh();
      setNotice({ tone: 'success', message: 'Document stored in local repository.' });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleUploadVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!versionDoc || !versionFile) return;
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', versionFile);
      fd.append('notes', versionNotes);
      const updated = await apiRequest<DocumentItem>(`/documents/${versionDoc.id}/versions`, {
        method: 'POST',
        body: fd,
      });
      setVersionDoc(updated);
      setVersionFile(null);
      setVersionNotes('');
      await onRefresh();
      setNotice({ tone: 'success', message: `Uploaded version ${updated.currentVersion}.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Version upload failed.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setNotice(null);
    try {
      await apiRequest(`/documents/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      if (versionDoc?.id === confirmDelete.id) setVersionDoc(null);
      await onRefresh();
      setNotice({ tone: 'success', message: `Deleted ${confirmDelete.title} and its stored versions.` });
    } catch (err) {
      setNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Document Repository"
        subtitle="Local file vault with category indexing and separate version files (max 10 MB per upload)"
        actions={
          <button
            type="button"
            onClick={() => {
              setCaseId(cases[0]?.id || '');
