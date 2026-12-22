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
