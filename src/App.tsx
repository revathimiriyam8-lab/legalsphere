import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { apiRequest, setAuthToken } from './api.ts';
import type {
  AppSection,
  CaseItem,
  Client,
  DashboardData,
  DocumentItem,
  FirmSettings,
  Hearing,
  Invoice,
  TaskItem,
  TimeEntry,
  User,
  UserRole,
} from './types.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthView } from './components/AuthView.tsx';
import { DashboardModule } from './components/DashboardModule.tsx';
import { ClientsModule } from './components/ClientsModule.tsx';
import { CasesModule } from './components/CasesModule.tsx';
import { DocumentsModule } from './components/DocumentsModule.tsx';
import { HearingsModule } from './components/HearingsModule.tsx';
import { TasksModule } from './components/TasksModule.tsx';
import { TimeTrackingModule } from './components/TimeTrackingModule.tsx';
import { BillingModule } from './components/BillingModule.tsx';
import { TeamModule } from './components/TeamModule.tsx';
import { ReportsModule, type ReportsPayload } from './components/ReportsModule.tsx';
import { SettingsModule } from './components/SettingsModule.tsx';

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'cases', label: 'Cases & Matters', icon: Briefcase },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'hearings', label: 'Hearings & Calendar', icon: Calendar },
  { id: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
  { id: 'time', label: 'Time Tracking', icon: Clock },
  { id: 'billing', label: 'Billing & Invoices', icon: Receipt },
  { id: 'team', label: 'Legal Team', icon: UsersRound },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [viewMode, setViewMode] = useState<'landing' | 'login' | 'register' | 'app'>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [hearings, setHearings] = useState<Hearing[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [team, setTeam] = useState<User[]>([]);
  const [settings, setSettings] = useState<FirmSettings | null>(null);
  const [reports, setReports] = useState<ReportsPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    setGlobalError(null);
    try {
      const [
        dashData,
        clientsData,
        casesData,
        docsData,
        hearingsData,
        tasksData,
        timeData,
        invData,
        teamData,
        settingsData,
        reportsData,
      ] = await Promise.all([
        apiRequest<DashboardData>('/dashboard'),
        apiRequest<Client[]>('/clients'),
        apiRequest<CaseItem[]>('/cases'),
        apiRequest<DocumentItem[]>('/documents'),
        apiRequest<Hearing[]>('/hearings'),
        apiRequest<TaskItem[]>('/tasks'),
        apiRequest<TimeEntry[]>('/time-entries'),
        apiRequest<Invoice[]>('/invoices'),
        apiRequest<User[]>('/team'),
        apiRequest<FirmSettings>('/settings'),
        apiRequest<ReportsPayload>('/reports'),
      ]);
      setDashboard(dashData);
      setClients(clientsData);
      setCases(casesData);
      setDocuments(docsData);
      setHearings(hearingsData);
      setTasks(tasksData);
      setTimeEntries(timeData);
      setInvoices(invData);
      setTeam(teamData);
      setSettings(settingsData);
      setReports(reportsData);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to load practice data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'app' && user) {
      void loadWorkspaceData();
    }
  }, [viewMode, user, loadWorkspaceData]);

  function handleAuthenticated(token: string, nextUser: User) {
    setAuthToken(token);
    setUser(nextUser);
    setSection('dashboard');
    setViewMode('app');
  }

  async function handleQuickDemo(role: UserRole) {
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      handleAuthenticated(res.token, res.user);
    } catch {
      setViewMode('login');
    }
