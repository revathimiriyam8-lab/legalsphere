import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { downloadAuthenticatedFile } from '../api.ts';
import type { DashboardData, Hearing, Invoice } from '../types.ts';
import {
  btnSecondaryClass,
  formatCurrency,
  formatDate,
  SectionHeader,
  statusTextColor,
} from './ui.tsx';

export interface ReportsPayload extends DashboardData {
  hearingsReport: Array<Hearing & { caseNumber: string; caseTitle: string }>;
  invoicesReport: Array<Invoice & { clientName: string; balance: number }>;
}

interface ReportsModuleProps {
  reports: ReportsPayload | null;
}

export function ReportsModule({ reports }: ReportsModuleProps) {
  if (!reports) {
    return (
      <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-8 text-sm text-[#6B635E]">
        Loading practice reports...
      </div>
    );
  }

  const {
    metrics,
    casesByPracticeArea,
    caseStatusOverview,
    workload,
    clientActivity,
    hearingsReport,
    currency,
  } = reports;

  return (
    <div>
      <SectionHeader
        title="Reports & Analytics"
        subtitle="Practice performance, case volume, lawyer workload, billing revenue, and client activity"
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                downloadAuthenticatedFile('/exports/reports?format=csv', 'legalsphere_report.csv')
              }
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
