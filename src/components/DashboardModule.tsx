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
