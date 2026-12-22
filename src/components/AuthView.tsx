import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../api.ts';
import type { User, UserRole } from '../types.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  NoticeBanner,
} from './ui.tsx';

interface AuthViewProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onAuthenticated: (token: string, user: User) => void;
  onBack: () => void;
}

const DEMO_ROLES: Array<{ role: UserRole; name: string; title: string }> = [
  { role: 'Administrator', name: 'Arthur Pendelton', title: 'Managing Partner' },
  { role: 'Lawyer', name: 'Evelyn Mercer', title: 'Senior Litigation Counsel' },
  { role: 'Paralegal', name: 'Nadia Alvarez', title: 'Senior Case Paralegal' },
  { role: 'Office Staff', name: 'Thomas Gallagher', title: 'Billing Coordinator' },
];

export function AuthView({ mode, onSwitchMode, onAuthenticated, onBack }: AuthViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<'Lawyer' | 'Paralegal' | 'Office Staff'>('Lawyer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, role, title }),
        });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSignIn(demoRole: UserRole) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF8F1] flex flex-col lg:flex-row">
      {/* Left Architectural Column */}
      <div className="relative hidden lg:flex lg:w-5/12 flex-col justify-between bg-[#2C0B10] p-12 text-[#FBF8F1] overflow-hidden">
        <img
          src="/src/assets/images/hero_law_library_1797834126731.jpg"
          alt="LegalSphere Chambers library"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#E8E0CC] hover:text-[#C6A46E] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to overview
          </button>
          <h1 className="mt-12 font-display text-5xl font-semibold leading-tight">
            LegalSphere
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#E8E0CC]">
            Private practice administration for managing clients, matters, local case documents,
            court schedules, and firm billing.
          </p>
        </div>
        <div className="relative z-10 border-t border-[#742330] pt-6 text-xs leading-relaxed text-[#D8CEB5]">
          All sample client profiles, cases, documents, and invoices are fictional records stored
          locally in JSON for demonstration and administrative evaluation.
        </div>
      </div>

      {/* Right Form Column */}
      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={onBack}
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B635E] hover:text-[#5C1A24] lg:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <div className="mb-6 flex items-center gap-1 rounded-lg border border-[#E8E0CC] bg-[#F4EFE3] p-1">
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('login');
              }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#FFFFFF] text-[#421119] shadow-sm'
                  : 'text-[#6B635E] hover:text-[#1F1C1B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('register');
              }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-[#FFFFFF] text-[#421119] shadow-sm'
                  : 'text-[#6B635E] hover:text-[#1F1C1B]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display text-3xl font-semibold text-[#1F1C1B]">
            {mode === 'login' ? 'Sign in to chambers' : 'Register staff account'}
          </h2>
          <p className="mt-1 text-sm text-[#6B635E]">
            {mode === 'login'
              ? 'Enter your credentials or select a seeded demonstration role below.'
              : 'New self-registered accounts can join as Lawyer, Paralegal, or Office Staff.'}
          </p>

          {error && (
            <div className="mt-4">
              <NoticeBanner tone="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className={labelClass} htmlFor="auth-name">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Morgan Holloway"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className={labelClass} htmlFor="auth-email">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@firm.example"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className={inputClass}
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="auth-role">
                    Practice Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'Lawyer' | 'Paralegal' | 'Office Staff')}
                    className={inputClass}
                  >
                    <option value="Lawyer">Lawyer</option>
                    <option value="Paralegal">Paralegal</option>
                    <option value="Office Staff">Office Staff</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="auth-title">
                    Job Title
                  </label>
                  <input
                    id="auth-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Associate Counsel"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full py-2.5`}>
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          {/* Seeded Demonstration Role Switcher */}
          <div className="mt-8 border-t border-[#E8E0CC] pt-6">
            <p className="text-xs font-medium text-[#6B635E]">
              Quick access to demonstration firm accounts
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoSignIn(item.role)}
                  className={`${btnSecondaryClass} flex-col items-start gap-0.5 px-3 py-2.5 text-left`}
                >
                  <span className="text-xs font-semibold text-[#421119]">{item.role}</span>
                  <span className="text-[11px] font-normal text-[#6B635E] truncate w-full">
                    {item.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
