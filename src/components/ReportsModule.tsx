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
              onClick={() =>
                downloadAuthenticatedFile('/exports/reports?format=json', 'legalsphere_report.json')
              }
              className={btnSecondaryClass}
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
          </>
        }
      />

      {/* Revenue & Hours Summary */}
      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#E8E0CC] md:grid-cols-4">
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Collected Revenue</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#2D5A3D] tabular-nums">
            {formatCurrency(metrics.collectedRevenue, currency)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Outstanding Receivables</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#421119] tabular-nums">
            {formatCurrency(metrics.outstandingAmount, currency)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Billable Hours</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1C1B] tabular-nums">
            {metrics.billableHours} hrs
          </p>
        </div>
        <div className="bg-[#FFFFFF] px-5 py-4">
          <p className="text-xs text-[#6B635E]">Billable Time Value</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#8D6E3B] tabular-nums">
            {formatCurrency(metrics.totalBillableValue, currency)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-7">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            Cases by Practice Area
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={casesByPracticeArea}
                margin={{ top: 8, right: 12, left: 0, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7D8" vertical={false} />
                <XAxis
                  dataKey="practiceArea"
                  tick={{ fill: '#3E3936', fontSize: 11 }}
                  angle={-15}
                  textAnchor="end"
                  axisLine={{ stroke: '#E8E0CC' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#6B635E', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
