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
