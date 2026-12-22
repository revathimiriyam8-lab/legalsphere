import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { AppSection, DashboardData, User } from '../types.ts';
import {
  formatCurrency,
  formatDate,
  formatRelativeTime,
  SectionHeader,
  statusTextColor,
} from './ui.tsx';

interface DashboardModuleProps {
  data: DashboardData;
  user: User;
  onNavigate: (section: AppSection) => void;
}

const STATUS_COLORS: Record<string, string> = {
  Open: '#5C1A24',
  Discovery: '#8D6E3B',
  'In Court': '#B08D57',
  'On Hold': '#8C827B',
  Closed: '#3E3936',
};

export function DashboardModule({ data, user, onNavigate }: DashboardModuleProps) {
  const { metrics, monthlyBilling, caseStatusOverview, upcomingHearings, recentActivities, caseLookup, currency } = data;

  const caseName = (id: string) => {
    const match = caseLookup.find((c) => c.id === id);
    return match ? `${match.caseNumber} · ${match.title}` : 'Unlinked matter';
  };

  const kpis = [
    {
      label: 'Active Cases',
      value: String(metrics.activeCases),
      sub: `${metrics.totalCases} total matters`,
      target: 'cases' as AppSection,
    },
    {
      label: 'New Clients (30d)',
      value: String(metrics.newClients),
      sub: `${metrics.totalClients} total profiles`,
      target: 'clients' as AppSection,
    },
    {
      label: 'Upcoming Hearings',
      value: String(metrics.upcomingHearings),
      sub: 'Scheduled on docket',
      target: 'hearings' as AppSection,
    },
    {
      label: 'Pending Tasks',
      value: String(metrics.pendingTasks),
      sub: metrics.overdueTasks > 0 ? `${metrics.overdueTasks} overdue` : 'All on schedule',
      target: 'tasks' as AppSection,
      highlightSub: metrics.overdueTasks > 0,
    },
    {
      label: 'Outstanding Invoices',
      value: formatCurrency(metrics.outstandingAmount, currency),
      sub: `${metrics.outstandingInvoiceCount} unpaid statements`,
      target: 'billing' as AppSection,
    },
  ];

  return (
    <div>
      <SectionHeader
        title={`Welcome, ${user.name.split(' ')[0]}`}
        subtitle={`${user.title} · ${user.role} workspace`}
        actions={
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CEB5] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#1F1C1B] hover:bg-[#F4EFE3] transition-colors whitespace-nowrap"
          >
            View Reports
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#E8E0CC] sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.target)}
            className="group bg-[#FFFFFF] px-5 py-5 text-left hover:bg-[#FAF7F0] transition-colors"
          >
            <p className="text-xs font-medium text-[#6B635E]">{kpi.label}</p>
            <p className="mt-2 font-mono text-2xl font-medium text-[#1F1C1B] tabular-nums truncate">
              {kpi.value}
            </p>
            <p
              className={`mt-1 text-xs tabular-nums ${
                kpi.highlightSub ? 'font-medium text-[#8B2028]' : 'text-[#8C827B]'
              }`}
            >
              {kpi.sub}
            </p>
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
                Monthly Billing Summary
              </h2>
              <p className="text-xs text-[#6B635E]">
                Invoiced totals compared against recorded payments (last 6 months)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#3E3936]">
              <span>Invoiced (Burgundy)</span>
              <span aria-hidden="true">·</span>
              <span>Collected (Gold)</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBilling} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7D8" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#6B635E', fontSize: 12 }}
                  axisLine={{ stroke: '#E8E0CC' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B635E', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: '#FBF8F1',
                    borderColor: '#D8CEB5',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="invoiced" name="Invoiced" fill="#5C1A24" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#B08D57" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
              Case Status Overview
            </h2>
            <p className="text-xs text-[#6B635E]">
              Distribution of all open, active, and closed firm matters
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={caseStatusOverview}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7D8" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#6B635E', fontSize: 12 }}
                  axisLine={{ stroke: '#E8E0CC' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={82}
                  tick={{ fill: '#3E3936', fontSize: 12 }}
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
                <Bar dataKey="count" name="Cases" radius={[0, 3, 3, 0]}>
                  {caseStatusOverview.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] || '#5C1A24'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Upcoming Hearings & Recent Activity */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
              Upcoming Hearings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('hearings')}
              className="text-xs font-medium text-[#5C1A24] hover:underline"
            >
              Open calendar
            </button>
          </div>
          {upcomingHearings.length === 0 ? (
            <p className="py-6 text-sm text-[#6B635E]">No upcoming hearings scheduled.</p>
          ) : (
            <div className="divide-y divide-[#EDE7D8]">
              {upcomingHearings.map((h) => (
                <div key={h.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F1C1B] truncate">{h.title}</p>
                    <p className="mt-0.5 text-xs text-[#6B635E] truncate">
                      {caseName(h.caseId)} · {h.courtVenue || 'Venue TBD'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-medium text-[#421119] tabular-nums">
                      {formatDate(h.date)}
                    </p>
                    <p className="font-mono text-[11px] text-[#6B635E] tabular-nums">
                      {h.time} · <span className={statusTextColor(h.status)}>{h.status}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#1F1C1B]">
              Recent Office Activity
            </h2>
            <span className="font-mono text-xs text-[#8C827B] tabular-nums">
              {metrics.billableHours} billable hrs logged
            </span>
          </div>
          {recentActivities.length === 0 ? (
            <p className="py-6 text-sm text-[#6B635E]">No recent activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#EDE7D8]">
              {recentActivities.slice(0, 6).map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-[#1F1C1B]">
                      <span className="font-medium">{a.actorName}</span>{' '}
                      <span className="text-[#3E3936]">{a.action.toLowerCase()}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B635E] truncate">{a.detail}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#8C827B] tabular-nums">
                    {formatRelativeTime(a.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Administrative Disclaimer */}
      <p className="mt-6 text-xs text-[#8C827B]">{data.disclaimer}</p>
    </div>
  );
}
