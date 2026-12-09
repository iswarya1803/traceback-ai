import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { isFirebaseClientConfigured } from '../services/firebaseClient';
import type { UserRole } from '../types/api';

export function AuthPage() {
  const { signInDemo, signInGoogle, signInEmail, signUpEmail, health } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('owner');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const demoAllowed = health?.demoAuthEnabled ?? import.meta.env.VITE_ENABLE_DEMO_MODE !== 'false';

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!isFirebaseClientConfigured) {
        const slug = email.split('@')[0]?.replace(/[^a-zA-Z0-9_-]/g, '') || 'user';
        await signInDemo(`demo-${slug}`, role, displayName || slug);
      } else if (mode === 'signin') {
        await signInEmail(email, password);
      } else {
        await signUpEmail(email, password, displayName || 'TraceBack User', role);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError('');
    setBusy(true);
    try {
      await signInGoogle(role);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoPersona(uid: string, demoRole: UserRole, name: string) {
    setError('');
    setBusy(true);
    try {
      await signInDemo(uid, demoRole, name);
      navigate(demoRole === 'admin' ? '/admin' : from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 md:grid-cols-2">
        {/* Firebase Authentication Panel */}
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#00D9FF]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Firebase Authentication
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
            {mode === 'signin' ? 'Sign In to TraceBack AI' : 'Create Investigator Account'}
          </h1>

          {!isFirebaseClientConfigured && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              Firebase Web SDK keys are not set in `.env`. Use a clearly labelled Demo Persona on the
              right to test all workflows locally, or add `VITE_FIREBASE_*` variables for live Firebase login.
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                  placeholder="Ananya Sharma"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                placeholder="you@campus.edu"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                placeholder="••••••••"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-role" className="block text-xs font-medium text-slate-300">
                  Primary Role
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                >
                  <option value="owner">Item Owner</option>
                  <option value="finder">Item Finder</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#00D9FF] py-2.5 text-sm font-semibold text-[#060B18] transition hover:bg-[#33E1FF] disabled:opacity-40"
            >
              {mode === 'signin' ? 'Sign In with Email' : 'Create Account'}
            </button>
          </form>

          <button
            type="button"
            disabled={busy || !isFirebaseClientConfigured}
            onClick={handleGoogle}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#060B18] py-2.5 text-sm font-medium text-[#F8FAFC] hover:border-[#00D9FF]/50 disabled:opacity-40"
          >
            Continue with Google
          </button>

          <p className="mt-4 text-center text-xs text-slate-400">
            {mode === 'signin' ? 'Need an account?' : 'Already registered?'}{' '}
            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="font-semibold text-[#00D9FF] hover:underline"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </section>

        {/* Demo Mode Personas */}
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#8B5CF6]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Hackathon Evaluation Personas
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-[#F8FAFC]">
            Instant Role-Based Access (Demo Mode)
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Evaluate owner, finder, and administrator permissions with backend-enforced RBAC.
          </p>

          {!demoAllowed ? (
            <p className="mt-4 text-xs text-slate-400">
              Demo authentication is disabled in this production environment.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoPersona('demo-student-ananya', 'owner', 'Ananya (Owner)')}
                className="flex w-full items-center justify-between rounded-xl border border-[#00D9FF]/30 bg-[#060B18] p-4 text-left hover:border-[#00D9FF]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">Ananya — Item Owner</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Report lost items, inspect matches, verify ownership &amp; receive handover codes.
                  </p>
                </div>
                <UserCheck className="h-5 w-5 text-[#00D9FF]" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoPersona('demo-finder-rohan', 'finder', 'Rohan (Finder)')}
                className="flex w-full items-center justify-between rounded-xl border border-[#10B981]/30 bg-[#060B18] p-4 text-left hover:border-[#10B981]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">Rohan — Item Finder</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Log found belongings with confidential evidence, approve claims &amp; confirm recovery.
                  </p>
                </div>
                <UserCheck className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoPersona('demo-admin-desk', 'admin', 'Campus Security Admin')}
                className="flex w-full items-center justify-between rounded-xl border border-[#8B5CF6]/30 bg-[#060B18] p-4 text-left hover:border-[#8B5CF6]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">Security Desk — Administrator</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Review suspicious claims, audit AI agent logs &amp; manage disputes.
                  </p>
                </div>
                <ShieldCheck className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
