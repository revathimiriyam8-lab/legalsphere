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
