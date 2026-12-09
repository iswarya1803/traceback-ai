import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  Sparkles,
  X
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiFetch } from '../services/apiClient';
import type { AppNotification } from '../types/api';

export function Navbar() {
  const { user, health, logout, isDemoSession } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    let cancelled = false;
    async function loadNotifs() {
      try {
        const res = await apiFetch<{ notifications: AppNotification[]; unreadCount: number }>(
          '/api/notifications'
        );
        if (!cancelled) {
          setNotifications(res.notifications);
          setUnreadCount(res.unreadCount);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    loadNotifs();
    const timer = setInterval(loadNotifs, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user, location.pathname]);

  async function markRead(id: string) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  }

  const navLinks = [
    { to: '/report-lost', label: 'Report Lost' },
    { to: '/report-found', label: 'Report Found' },
    { to: '/demo', label: 'Live Demo' },
    { to: '/dashboard', label: 'Dashboard' },
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : [])
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#00D9FF]/15 bg-[#060B18]/85 backdrop-blur-md">
      <nav
        aria-label="Primary Navigation"
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6"
      >
        <Link to="/" className="flex items-center gap-2.5 text-[#F8FAFC] hover:opacity-90">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#00D9FF]/40 bg-[#0B1426] shadow-glow">
            <Search className="h-4 w-4 text-[#00D9FF]" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            TraceBack <span className="text-[#00D9FF]">AI</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => {
            const active = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm font-medium transition-colors ${
                  active ? 'text-[#00D9FF]' : 'text-slate-300 hover:text-[#F8FAFC]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Status & Auth Controls */}
        <div className="flex items-center gap-3">
          {health && (
            <span
              title={`Storage: ${health.storageBackend} | Model: ${health.geminiModel}`}
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] lg:inline-flex ${
                health.geminiMode === 'gemini'
                  ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                  : 'border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#C4B5FD]'
              }`}
            >
              <Cpu className="h-3 w-3" aria-hidden="true" />
              {health.geminiMode === 'gemini' ? 'Gemini Live' : 'Simulation Mode'}
            </span>
          )}

          {user && (
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg border border-slate-700/80 bg-[#0B1426] p-2 text-slate-200 hover:border-[#00D9FF]/50"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#00D9FF] px-1 text-[10px] font-bold text-[#060B18]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#00D9FF]/25 bg-[#0B1426] p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#00D9FF]">
                      Detective Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No notifications yet.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.slice(0, 8).map((n) => (
                        <li
                          key={n.id}
                          className={`rounded-lg border p-2.5 text-xs ${
                            n.read
                              ? 'border-slate-800 bg-[#060B18]/60 text-slate-400'
                              : 'border-[#00D9FF]/30 bg-[#00D9FF]/5 text-slate-100'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-[#F8FAFC]">{n.title}</p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => markRead(n.id)}
                                className="shrink-0 text-[10px] text-[#00D9FF] hover:underline"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-slate-300">{n.message}</p>
                          {n.relatedInvestigationId && (
                            <Link
                              to={`/investigations/${n.relatedInvestigationId}`}
                              onClick={() => setNotifOpen(false)}
                              className="mt-1.5 inline-block text-[11px] font-medium text-[#00D9FF] hover:underline"
                            >
                              Open Investigation Room →
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/dashboard"
                className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0B1426] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#00D9FF]/50"
              >
                {user.role === 'admin' ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                ) : (
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#00D9FF]" aria-hidden="true" />
                )}
                <span>{user.displayName}</span>
                <span className="rounded bg-[#00D9FF]/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#00D9FF]">
                  {isDemoSession ? `Demo ${user.role}` : user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                className="rounded-lg border border-slate-700/80 bg-[#0B1426] p-2 text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D9FF] px-3.5 py-2 text-xs font-semibold text-[#060B18] transition hover:bg-[#33E1FF]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            className="rounded-lg border border-slate-700 p-2 text-slate-200 md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-slate-800 bg-[#0B1426] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-300 hover:bg-slate-800"
              >
                Sign Out ({user.displayName})
              </button>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#00D9FF] px-3 py-2 text-center text-sm font-semibold text-[#060B18]"
              >
                Sign In / Demo Mode
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
