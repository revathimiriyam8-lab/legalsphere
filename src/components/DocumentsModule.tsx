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
              setUploadOpen(true);
            }}
            className={btnPrimaryClass}
          >
            <Upload className="h-4 w-4" />
            Upload Document
          </button>
        }
      />

      {notice && (
        <NoticeBanner tone={notice.tone} message={notice.message} onDismiss={() => setNotice(null)} />
      )}

      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8C827B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents by title, description, or matter..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="md:col-span-3">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={inputClass}>
            <option value="All">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4">
          <select value={caseFilter} onChange={(e) => setCaseFilter(e.target.value)} className={inputClass}>
            <option value="All">All cases</option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber} · {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No documents found"
          description="Upload contracts, evidence indexes, correspondence, or pleadings to link them to a case file."
          actionLabel="Upload First Document"
          onAction={() => {
            setCaseId(cases[0]?.id || '');
            setUploadOpen(true);
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Document Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Version / Size</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {filtered.map((d) => {
                const latest = d.versions[d.versions.length - 1];
                return (
                  <tr key={d.id} className="hover:bg-[#FAF7F0] transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#1F1C1B]">{d.title}</p>
                      <p className="text-xs text-[#6B635E] truncate max-w-xs">
                        {latest?.originalFileName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E3936]">{d.category}</td>
                    <td className="px-4 py-3 text-xs text-[#3E3936] max-w-[200px] truncate">
                      {caseLabel(d.caseId)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#6B635E] tabular-nums whitespace-nowrap">
                      {formatDate(d.documentDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#3E3936] tabular-nums whitespace-nowrap">
                      v{d.currentVersion} · {latest ? formatBytes(latest.sizeBytes) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            downloadAuthenticatedFile(
                              `/documents/${d.id}/download?version=${d.currentVersion}`,
                              latest?.originalFileName || 'document'
                            )
                          }
                          className={btnGhostClass}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() => setVersionDoc(d)}
                          className={btnGhostClass}
                        >
                          Versions
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(d)}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B2028] hover:bg-[#FBF2F3]"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload Disclaimer */}
      <p className="mt-4 text-xs text-[#8C827B]">
        Allowed file types: PDF, DOC, DOCX, TXT, CSV, RTF, XLSX, PNG, JPG. Uploaded documents are stored for administrative recordkeeping only and are not legally verified by LegalSphere.
      </p>

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        title="Upload Case Document"
        subtitle="Files are validated, renamed safely, and stored in the local uploads directory."
        onClose={() => setUploadOpen(false)}
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="doc-title">Document Title *</label>
            <input
              id="doc-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Executed Amendment Schedule"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="doc-cat">Category</label>
              <select
                id="doc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="doc-date">Document Date</label>
              <input
                id="doc-date"
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="doc-case">Associated Case *</label>
            <select
              id="doc-case"
              required
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className={inputClass}
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseNumber} · {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="doc-file">Select File (max 10 MB) *</label>
            <input
              id="doc-file"
              type="file"
              required
              accept=".pdf,.doc,.docx,.txt,.csv,.rtf,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="doc-desc">Description</label>
            <textarea
              id="doc-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="doc-notes">Version Note</label>
            <input
              id="doc-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Initial working draft"
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E0CC] pt-4">
            <button type="button" onClick={() => setUploadOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={uploading} className={btnPrimaryClass}>
              {uploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Version History Modal */}
      <Modal
        open={Boolean(versionDoc)}
        title={versionDoc?.title || ''}
        subtitle={versionDoc ? `${versionDoc.category} · ${caseLabel(versionDoc.caseId)}` : ''}
        onClose={() => setVersionDoc(null)}
        maxWidth="max-w-2xl"
      >
        {versionDoc && (
          <div className="space-y-5">
            <div className="divide-y divide-[#EDE7D8] rounded-md border border-[#E8E0CC] bg-[#FFFFFF]">
              {[...versionDoc.versions].reverse().map((v) => (
                <div key={v.version} className="flex items-start justify-between gap-4 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#1F1C1B]">
                      Version {v.version} — {v.originalFileName}
                    </p>
                    <p className="mt-0.5 text-[#6B635E]">
                      {v.uploadedBy} · {formatDate(v.uploadedAt)} · {formatBytes(v.sizeBytes)}
                    </p>
                    {v.notes && <p className="mt-1 text-[#3E3936]">{v.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAuthenticatedFile(
                        `/documents/${versionDoc.id}/download?version=${v.version}`,
                        v.originalFileName
                      )
                    }
                    className={btnGhostClass}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Get v{v.version}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleUploadVersion}
              className="space-y-3 rounded-md border border-[#E8E0CC] bg-[#F4EFE3]/60 p-4"
            >
              <h3 className="font-display text-lg font-semibold text-[#1F1C1B]">
                Upload New Revision (v{versionDoc.currentVersion + 1})
              </h3>
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.txt,.csv,.rtf,.xlsx,.png,.jpg,.jpeg"
                onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                className={inputClass}
              />
              <input
                value={versionNotes}
                onChange={(e) => setVersionNotes(e.target.value)}
                placeholder="Describe changes in this revision..."
                className={inputClass}
              />
              <button type="submit" disabled={uploading} className={btnPrimaryClass}>
                {uploading ? 'Uploading...' : 'Save New Version'}
              </button>
            </form>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete document record?"
        message={`This deletes "${confirmDelete?.title}" and all ${confirmDelete?.versions.length || 0} stored local version file(s).`}
        confirmLabel="Delete Document"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
