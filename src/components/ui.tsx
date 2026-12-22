import React from 'react';
import { X } from 'lucide-react';

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function statusTextColor(status: string): string {
  switch (status) {
    case 'Paid':
    case 'Completed':
    case 'Active':
      return 'text-[#2D5A3D]';
    case 'Overdue':
    case 'Urgent':
    case 'Cancelled':
      return 'text-[#8B2028]';
    case 'In Court':
    case 'Discovery':
    case 'High':
    case 'Scheduled':
    case 'Issued':
      return 'text-[#8D6E3B]';
    default:
      return 'text-[#5A524C]';
  }
}

export const inputClass =
  'w-full rounded-md border border-[#D8CEB5] bg-[#FFFFFF] px-3 py-2 text-sm text-[#1F1C1B] placeholder:text-[#8C827B] focus:border-[#5C1A24] focus:outline-none transition-colors';

export const labelClass = 'block text-xs font-medium text-[#3E3936] mb-1';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 rounded-md bg-[#5C1A24] px-4 py-2 text-sm font-medium text-[#FBF8F1] hover:bg-[#421119] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-md border border-[#D8CEB5] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1F1C1B] hover:bg-[#F4EFE3] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';

export const btnGhostClass =
  'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#5C1A24] hover:bg-[#F4E9EB] transition-colors whitespace-nowrap shrink-0';

export const btnDangerClass =
  'inline-flex items-center justify-center gap-2 rounded-md bg-[#8B2028] px-4 py-2 text-sm font-medium text-[#FBF8F1] hover:bg-[#6B161D] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171413]/55 p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative w-full ${maxWidth} rounded-lg border border-[#D8CEB5] bg-[#FBF8F1] shadow-xl my-auto`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E0CC] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B] leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6B635E]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#6B635E] hover:bg-[#E8E0CC] hover:text-[#1F1C1B] transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-[#3E3936]">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button type="button" onClick={onCancel} className={btnSecondaryClass}>
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={destructive ? btnDangerClass : btnPrimaryClass}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#D8CEB5] bg-[#FFFFFF]/60 px-6 py-12 text-center">
      <h3 className="font-display text-xl font-semibold text-[#1F1C1B]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B635E]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <button type="button" onClick={onAction} className={btnPrimaryClass}>
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#E8E0CC] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1F1C1B] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[#6B635E]">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function NoticeBanner({
  tone,
  message,
  onDismiss,
}: {
  tone: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}) {
  const styles =
    tone === 'error'
      ? 'border-[#D9B5B8] bg-[#FBF2F3] text-[#7A1D24]'
      : tone === 'success'
      ? 'border-[#BDD2C4] bg-[#F2F7F4] text-[#265035]'
      : 'border-[#E0D2B5] bg-[#FAF4E8] text-[#6B532C]';
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-sm ${styles}`}>
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium underline hover:no-underline whitespace-nowrap"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
