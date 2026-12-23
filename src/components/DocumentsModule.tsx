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
