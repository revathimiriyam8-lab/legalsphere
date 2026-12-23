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
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FBF8F1',
                    borderColor: '#D8CEB5',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Matters" fill="#5C1A24" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-5">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            Case Status Breakdown
          </h2>
          <div className="mt-4 divide-y divide-[#EDE7D8]">
            {caseStatusOverview.map((row) => {
              const pct = metrics.totalCases
                ? Math.round((row.count / metrics.totalCases) * 100)
                : 0;
              return (
                <div key={row.status} className="flex items-center justify-between py-3 text-sm">
                  <span className={`font-medium ${statusTextColor(row.status)}`}>{row.status}</span>
                  <span className="font-mono text-xs text-[#3E3936] tabular-nums">
                    {row.count} matter{row.count === 1 ? '' : 's'} · {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lawyer Workload Table */}
      <div className="mb-6 rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] overflow-x-auto">
        <div className="border-b border-[#E8E0CC] px-5 py-4">
          <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
            Lawyer &amp; Staff Workload
          </h2>
        </div>
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-xs font-medium text-[#5A524C]">
            <tr>
              <th className="px-5 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Active Matters</th>
              <th className="px-4 py-3 text-right">Open Tasks</th>
              <th className="px-4 py-3 text-right">Total Hrs</th>
              <th className="px-4 py-3 text-right">Billable Hrs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE7D8]">
            {workload.map((w) => (
              <tr key={w.userId}>
                <td className="px-5 py-3 font-medium text-[#1F1C1B]">{w.name}</td>
                <td className="px-4 py-3 text-xs text-[#6B635E]">{w.role}</td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.assignedCases}</td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.openTasks}</td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.totalHours}</td>
                <td className="px-4 py-3 text-right font-mono text-xs font-medium text-[#421119] tabular-nums">
                  {w.billableHours}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Client Activity & Hearing Schedule */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] overflow-x-auto lg:col-span-7">
          <div className="border-b border-[#E8E0CC] px-5 py-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
              Client Activity &amp; Billing
            </h2>
          </div>
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-[#E8E0CC] bg-[#F4EFE3]/70 text-[#5A524C]">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-3 py-3 text-right">Cases</th>
                <th className="px-3 py-3 text-right">Billed</th>
                <th className="px-3 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7D8]">
              {clientActivity.map((c) => (
                <tr key={c.clientId}>
                  <td className="px-4 py-2.5 font-medium text-[#1F1C1B]">{c.name}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.caseCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatCurrency(c.billed, currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#2D5A3D] tabular-nums">
                    {formatCurrency(c.paid, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-[#421119] tabular-nums">
                    {formatCurrency(c.outstanding, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] overflow-hidden lg:col-span-5">
          <div className="border-b border-[#E8E0CC] px-5 py-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
              Hearing Calendar Report
            </h2>
          </div>
          <div className="divide-y divide-[#EDE7D8]">
            {hearingsReport.slice(0, 7).map((h) => (
              <div key={h.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[#1F1C1B] truncate">{h.title}</p>
                  <p className="text-[#6B635E] truncate">{h.caseNumber} · {h.courtVenue}</p>
                </div>
                <span className="shrink-0 font-mono text-[#421119] tabular-nums">
                  {formatDate(h.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
