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
                </button>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-2 rounded-md border border-[#C6A46E] bg-transparent px-6 py-3 text-sm font-medium text-[#421119] hover:bg-[#F4EFE3] transition-colors whitespace-nowrap"
                >
                  Login to Chambers
                </button>
              </div>

              <p className="mt-6 text-xs leading-relaxed text-[#6B635E]">
                Administrative notice: LegalSphere is a practice management tool and does not
                provide legal advice, legal opinions, or automated document verification.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] overflow-hidden rounded-lg border border-[#D8CEB5] bg-[#2C0B10]">
                <img
                  src={HERO_IMG}
                  alt="Law firm reference library with walnut shelves and warm brass desk lamps"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#171413]/75 via-[#171413]/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 text-[#FBF8F1]">
                  <p className="font-display text-2xl font-medium">
                    Built for daily chambers administration
                  </p>
                  <p className="mt-1 text-xs text-[#E8E0CC]">
                    Structured JSON records · Local document storage · Role-based access
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Operational Summary Strip */}
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#E8E0CC] md:grid-cols-4">
            <div className="bg-[#FFFFFF] px-6 py-5">
              <p className="font-mono text-2xl font-medium text-[#421119] tabular-nums">11</p>
              <p className="mt-1 text-xs text-[#6B635E]">Integrated office modules</p>
            </div>
            <div className="bg-[#FFFFFF] px-6 py-5">
              <p className="font-mono text-2xl font-medium text-[#421119] tabular-nums">4</p>
              <p className="mt-1 text-xs text-[#6B635E]">Role-based permission tiers</p>
            </div>
            <div className="bg-[#FFFFFF] px-6 py-5">
              <p className="font-mono text-2xl font-medium text-[#421119] tabular-nums">Local</p>
              <p className="mt-1 text-xs text-[#6B635E]">JSON records &amp; document vault</p>
            </div>
            <div className="bg-[#FFFFFF] px-6 py-5">
              <p className="font-mono text-2xl font-medium text-[#421119] tabular-nums">CSV / JSON</p>
              <p className="mt-1 text-xs text-[#6B635E]">Reports, billing &amp; firm backups</p>
            </div>
          </div>
        </section>

        {/* Core Modules */}
        <section id="modules" className="border-t border-[#E8E0CC] bg-[#F4EFE3]/60 py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-4xl font-semibold text-[#1F1C1B]">
                Coordinated legal office operations
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#3E3936]">
                Every record links back to its client and matter number so attorneys, paralegals,
                and billing staff share a single administrative record without spreadsheets or
                scattered folders.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {MODULES.map((m) => (
                <article
                  key={m.num}
                  className="rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-7"
                >
                  <p className="font-mono text-xs text-[#8D6E3B] tabular-nums">{m.num}.</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-[#1F1C1B]">
                    {m.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#3E3936]">{m.description}</p>
                </article>
              ))}
            </div>

            {/* Editorial Media Split */}
            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#2C0B10] lg:col-span-7">
                <img
                  src={BOARDROOM_IMG}
                  alt="Conference table with cream parchment dossier tied in muted gold ribbon and burgundy portfolio"
                  referrerPolicy="no-referrer"
                  className="h-72 w-full object-cover lg:h-80"
                />
              </div>
              <div className="flex flex-col justify-between rounded-lg border border-[#E8E0CC] bg-[#421119] p-8 text-[#FBF8F1] lg:col-span-5">
                <div>
                  <h3 className="font-display text-3xl font-semibold leading-tight">
                    Audit-ready billing &amp; printable invoices
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#E8E0CC]">
                    Convert tracked billable hours, fixed fees, and case expenses into formatted
                    client invoices with partial payment logs, discount fields, and one-click print
                    output.
                  </p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#742330] pt-5 text-xs text-[#E8E0CC]">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-[#C6A46E]" />
                    <span>Invoice Ledger</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#C6A46E]" />
                    <span>Court Docket</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#C6A46E]" />
                    <span>Versioned Files</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#C6A46E]" />
                    <span>Role Controls</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Roles & Quick Demo Section */}
        <section id="roles" className="border-t border-[#E8E0CC] py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <h2 className="font-display text-4xl font-semibold text-[#1F1C1B]">
                  Role-specific access across your firm
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#3E3936]">
                  Explore the fictional demonstration firm immediately by selecting any office
                  role below, or register a dedicated account on the sign-in screen.
                </p>
                <div className="mt-6 overflow-hidden rounded-lg border border-[#E8E0CC] bg-[#1F1C1B]">
                  <img
                    src={COURTHOUSE_IMG}
                    alt="Classical limestone courthouse columns at golden hour"
                    referrerPolicy="no-referrer"
                    className="h-56 w-full object-cover"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                {ROLES.map((item) => (
                  <div
                    key={item.role}
                    className="flex flex-col justify-between rounded-lg border border-[#E8E0CC] bg-[#FFFFFF] p-6"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[#5C1A24]">
                        {item.role === 'Administrator' ? (
                          <ShieldCheck className="h-4 w-4 text-[#8D6E3B]" />
                        ) : item.role === 'Lawyer' ? (
                          <Scale className="h-4 w-4 text-[#8D6E3B]" />
                        ) : (
                          <Users className="h-4 w-4 text-[#8D6E3B]" />
                        )}
                        <h3 className="font-display text-2xl font-semibold text-[#1F1C1B]">
                          {item.role}
                        </h3>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#3E3936]">{item.scope}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickDemo(item.role)}
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#5C1A24] hover:text-[#421119] transition-colors"
                    >
                      Open as {item.role}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E8E0CC] bg-[#1F1C1B] text-[#E8E0CC]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-xl font-semibold text-[#FBF8F1]">LegalSphere</p>
            <p className="mt-1 text-xs text-[#B5ABA4]">
              Legal office administration software. Does not provide legal advice or verify documents.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs text-[#E8E0CC]">
            <button type="button" onClick={onOpenLogin} className="hover:text-[#C6A46E]">
              Login
            </button>
            <button type="button" onClick={onOpenRegister} className="hover:text-[#C6A46E]">
              Get Started
            </button>
            <a href="#modules" className="hover:text-[#C6A46E]">
              Modules
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
