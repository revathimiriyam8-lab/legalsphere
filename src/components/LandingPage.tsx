import { ArrowRight, FileText, Calendar, Receipt, Scale, ShieldCheck, Users } from 'lucide-react';
import type { UserRole } from '../types.ts';

interface LandingPageProps {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onQuickDemo: (role: UserRole) => void;
}

const HERO_IMG = '/src/assets/images/hero_law_library_1797834126731.jpg';
const BOARDROOM_IMG = '/src/assets/images/law_office_boardroom_1797834124484.jpg';
const COURTHOUSE_IMG = '/src/assets/images/courthouse_architecture_1797834125376.jpg';

const MODULES = [
  {
    num: '01',
    title: 'Client & Matter Registry',
    description:
      'Maintain individual and organization profiles, communication logs, case reference numbers, opposing counsel details, and chronological activity timelines.',
  },
  {
    num: '02',
    title: 'Document Repository & Versioning',
    description:
      'Store contracts, pleadings, correspondence, and exhibits locally with file-type validation, size limits, downloadable revisions, and separate version archives.',
  },
  {
    num: '03',
    title: 'Hearing Calendar & Deadlines',
    description:
      'Coordinate court venues, rooms, judges, preparation checklists, upcoming hearing alerts, team task assignments, and overdue deadline tracking.',
  },
  {
    num: '04',
    title: 'Time Tracking & Billing',
    description:
      'Log billable and non-billable hours against configurable role rates, prepare itemized invoices, record payments, print statements, and export CSV or JSON.',
  },
];

const ROLES: Array<{ role: UserRole; scope: string }> = [
  {
    role: 'Administrator',
    scope: 'Full office oversight, firm settings, rate tables, staff roles, backup, and restore.',
  },
  {
    role: 'Lawyer',
    scope: 'Case leadership, client records, hearings, document versions, time entries, and invoicing.',
  },
  {
    role: 'Paralegal',
    scope: 'Matter preparation, document indexing, exhibit versioning, court schedules, and deadlines.',
  },
  {
    role: 'Office Staff',
    scope: 'Client intake logs, billing coordination, payment records, filing tasks, and exports.',
  },
];

export function LandingPage({ onOpenLogin, onOpenRegister, onQuickDemo }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1F1C1B]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E8E0CC] bg-[#FBF8F1]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#421119] whitespace-nowrap shrink-0"
          >
            LegalSphere
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3E3936]">
            <a
              href="#overview"
              className="hover:text-[#5C1A24] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#modules"
              className="hover:text-[#5C1A24] transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#roles"
              className="hover:text-[#5C1A24] transition-colors whitespace-nowrap shrink-0"
            >
              Practice Roles
            </a>
            <button
              type="button"
              onClick={onOpenLogin}
              className="hover:text-[#5C1A24] transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenRegister}
              className="rounded-md bg-[#5C1A24] px-4 py-2 text-sm font-medium text-[#FBF8F1] hover:bg-[#421119] transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section
          id="overview"
          className="mx-auto max-w-7xl px-6 py-12 lg:py-16"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-medium tracking-[0.14em] text-[#8D6E3B] uppercase">
                Legal Office Administration Platform
              </p>
              <h1
                className="mt-4 font-display text-5xl font-semibold leading-[1.08] tracking-tight text-[#1F1C1B] sm:text-6xl"
                style={{ textWrap: 'balance' }}
              >
                Order and clarity for every matter in your practice.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#3E3936]">
                LegalSphere brings clients, cases, versioned documents, court hearings, team
                deadlines, time sheets, and client billing together inside one calm, disciplined
                workspace built exclusively for legal office operations.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="inline-flex items-center gap-2 rounded-md bg-[#5C1A24] px-6 py-3 text-sm font-medium text-[#FBF8F1] hover:bg-[#421119] transition-colors whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
