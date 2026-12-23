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
  }

  async function handleLogout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
    setViewMode('landing');
  }

  if (viewMode === 'landing') {
    return (
      <LandingPage
        onOpenLogin={() => setViewMode('login')}
        onOpenRegister={() => setViewMode('register')}
        onQuickDemo={handleQuickDemo}
      />
    );
  }

  if (viewMode === 'login' || viewMode === 'register') {
    return (
      <AuthView
        mode={viewMode}
        onSwitchMode={(m) => setViewMode(m)}
        onAuthenticated={handleAuthenticated}
        onBack={() => setViewMode('landing')}
      />
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const upcomingAlertCount = hearings.filter(
    (h) => h.status === 'Scheduled' && h.date >= today && h.date <= nextWeek
  ).length;

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === section)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1F1C1B] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[#2C0B10] text-[#FBF8F1] border-r border-[#421119]">
        <div className="flex h-16 items-center justify-between border-b border-[#421119] px-6">
          <span className="font-display text-2xl font-semibold tracking-tight text-[#FBF8F1]">
            LegalSphere
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-[#5C1A24] text-[#FBF8F1] font-medium'
                    : 'text-[#D8CEB5] hover:bg-[#421119] hover:text-[#FBF8F1]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#C6A46E]' : 'text-[#A89B8F]'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'hearings' && upcomingAlertCount > 0 && (
                  <span className="font-mono text-[11px] text-[#C6A46E] tabular-nums">
                    {upcomingAlertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {user && (
          <div className="border-t border-[#421119] p-4">
            <p className="text-sm font-medium text-[#FBF8F1] truncate">{user.name}</p>
            <p className="text-xs text-[#C6A46E] truncate">{user.role}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-[#5C1A24] py-1.5 text-xs text-[#E8E0CC] hover:bg-[#421119] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#171413]/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[82vw] flex-col bg-[#2C0B10] text-[#FBF8F1]">
            <div className="flex h-16 items-center justify-between border-b border-[#421119] px-5">
              <span className="font-display text-2xl font-semibold">LegalSphere</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-[#D8CEB5]"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm ${
                      active ? 'bg-[#5C1A24] text-[#FBF8F1] font-medium' : 'text-[#D8CEB5]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            {user && (
              <div className="border-t border-[#421119] p-4">
                <p className="text-sm font-medium truncate">{user.name}</p>
                <p className="text-xs text-[#C6A46E]">{user.role}</p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-[#5C1A24] py-1.5 text-xs text-[#E8E0CC]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E8E0CC] bg-[#FBF8F1]/95 px-5 backdrop-blur-sm lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-[#3E3936] hover:bg-[#E8E0CC] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#6B635E] truncate">
              <span className="hidden sm:inline">{settings?.firmName || 'LegalSphere Chambers'}</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-[#1F1C1B] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs">
            {upcomingAlertCount > 0 && (
              <button
                type="button"
                onClick={() => setSection('hearings')}
                className="text-[#5C1A24] font-medium hover:underline whitespace-nowrap"
              >
                {upcomingAlertCount} hearing{upcomingAlertCount === 1 ? '' : 's'} this week
              </button>
            )}
            <span className="hidden sm:inline text-[#6B635E] whitespace-nowrap">
              {user?.name} · {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 px-5 py-7 lg:px-8 lg:py-8 max-w-[1400px] w-full mx-auto">
          {globalError && (
            <div className="mb-5 rounded-md border border-[#D9B5B8] bg-[#FBF2F3] px-4 py-3 text-sm text-[#7A1D24]">
              {globalError}
            </div>
          )}

          {loadingData && !dashboard ? (
            <div className="space-y-4">
              <div className="h-10 w-64 rounded bg-[#EDE7D8]" />
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-24 rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]" />
                ))}
              </div>
              <div className="h-72 rounded-lg border border-[#E8E0CC] bg-[#FFFFFF]" />
            </div>
          ) : (
            user &&
            settings && (
              <>
                {section === 'dashboard' && dashboard && (
                  <DashboardModule
                    data={dashboard}
                    user={user}
                    onNavigate={(s) => setSection(s)}
                  />
                )}
                {section === 'clients' && (
                  <ClientsModule
                    clients={clients}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'cases' && (
                  <CasesModule
                    cases={cases}
                    clients={clients}
                    team={team}
                    settings={settings}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'documents' && (
                  <DocumentsModule
                    documents={documents}
                    cases={cases}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'hearings' && (
                  <HearingsModule
                    hearings={hearings}
                    cases={cases}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'tasks' && (
                  <TasksModule
                    tasks={tasks}
                    cases={cases}
                    clients={clients}
                    team={team}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'time' && (
                  <TimeTrackingModule
                    entries={timeEntries}
                    cases={cases}
                    team={team}
                    settings={settings}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'billing' && (
                  <BillingModule
                    invoices={invoices}
                    clients={clients}
                    cases={cases}
                    timeEntries={timeEntries}
                    settings={settings}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'team' && (
                  <TeamModule
                    team={team}
                    settings={settings}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
                {section === 'reports' && <ReportsModule reports={reports} />}
                {section === 'settings' && (
                  <SettingsModule
                    settings={settings}
                    user={user}
                    onRefresh={loadWorkspaceData}
                  />
                )}
              </>
            )
          )}
        </main>
      </div>
    </div>
  );
}
