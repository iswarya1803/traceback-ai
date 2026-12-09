import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  PackageCheck,
  Search,
  Sparkles
} from 'lucide-react';
import { CampusMap, RecoveryQrTag, type MapPoint } from '../components/CampusMap';
import { useAuth } from '../hooks/useAuth';
import { apiFetch } from '../services/apiClient';
import type { FoundReport, Investigation, ItemCategory, LostReport } from '../types/api';

interface DashboardStats {
  totalLostReports: number;
  totalFoundReports: number;
  activeInvestigations: number;
  potentialMatches: number;
  pendingVerifications: number;
  suspiciousClaims: number;
  recoveredItems: number;
  averageMatchScore: number;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [mapPoints, setMapPoints] = useState<MapPoint[]>([]);
  const [lostReports, setLostReports] = useState<LostReport[]>([]);
  const [foundReports, setFoundReports] = useState<FoundReport[]>([]);
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ItemCategory | ''>('');
  const [includeDemo, setIncludeDemo] = useState(true);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (category) qs.set('category', category);
      if (includeDemo) qs.set('includeDemo', 'true');

      const [statsRes, lostRes, foundRes, invRes] = await Promise.all([
        apiFetch<{ stats: DashboardStats; mapPoints: MapPoint[] }>(
          `/api/dashboard/stats?includeDemo=${includeDemo}`
        ),
        apiFetch<{ reports: LostReport[] }>(`/api/reports/lost?${qs.toString()}`),
        apiFetch<{ reports: FoundReport[] }>(`/api/reports/found?${qs.toString()}`),
        user
          ? apiFetch<{ investigations: Investigation[] }>('/api/investigations')
          : apiFetch<{ investigations: Investigation[] }>('/api/investigations?demo=true')
      ]);

      setStats(statsRes.stats);
      setMapPoints(statsRes.mapPoints);
      setLostReports(lostRes.reports);
      setFoundReports(foundRes.reports);
      setInvestigations(invRes.investigations);
    } catch {
      // Handled gracefully with empty states
    } finally {
      setLoading(false);
    }
  }, [search, category, includeDemo, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#00D9FF]">
            Case Intelligence Center
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F8FAFC]">
            Investigation Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="rounded border-slate-600 bg-[#060B18]"
            />
            Include Demo Cases
          </label>
          <Link
            to="/report-lost"
            className="rounded-xl bg-[#00D9FF] px-4 py-2 text-xs font-semibold text-[#060B18]"
          >
            + Report Lost
          </Link>
          <Link
            to="/report-found"
            className="rounded-xl border border-[#10B981]/50 bg-[#10B981]/10 px-4 py-2 text-xs font-semibold text-[#10B981]"
          >
            + Report Found
          </Link>
        </div>
      </div>

      {/* Real Database Metrics */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Active Investigations', value: stats.activeInvestigations, accent: 'text-[#00D9FF]' },
            { label: 'Potential Matches', value: stats.potentialMatches, accent: 'text-[#8B5CF6]' },
            { label: 'Pending Verifications', value: stats.pendingVerifications, accent: 'text-amber-300' },
            { label: 'Recovered Items', value: stats.recoveredItems, accent: 'text-[#10B981]' }
          ].map((card) => (
            <div key={card.label} className="glass-panel rounded-2xl p-5">
              <p className="text-xs text-slate-400">{card.label}</p>
              <p className={`mt-2 font-display text-3xl font-bold ${card.accent}`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Natural-language search (item, brand, color, location, or Case ID)..."
            aria-label="Search reports"
            className="w-full rounded-xl border border-slate-700 bg-[#060B18] pl-9 pr-3.5 py-2 text-sm text-[#F8FAFC]"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ItemCategory | '')}
          className="rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
        >
          <option value="">All Categories</option>
          <option value="backpack">Backpack</option>
          <option value="wallet">Wallet</option>
          <option value="phone">Phone</option>
          <option value="keys">Keys</option>
          <option value="watch">Watch</option>
          <option value="electronics">Electronics</option>
          <option value="documents">Documents</option>
          <option value="accessories">Accessories</option>
          <option value="other">Other</option>
        </select>
      </div>

      {/* Active Investigations */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#F8FAFC] flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#00D9FF]" aria-hidden="true" />
          Autonomous Investigations ({investigations.length})
        </h2>
        {loading ? (
          <p className="text-sm text-slate-400">Loading investigations...</p>
        ) : investigations.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-sm text-slate-400">
            No investigations found yet. Try running the{' '}
            <Link to="/demo" className="text-[#00D9FF] underline">
              Hackathon Backpack Demo
            </Link>{' '}
            or submit a new lost/found report.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {investigations.map((inv) => (
              <div key={inv.id} className="glass-panel glass-panel-hover rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#00D9FF]">{inv.caseId}</span>
                      {inv.isDemo && (
                        <span className="rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#C4B5FD]">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">{inv.explanation}</p>
                  </div>
                  <span className="shrink-0 rounded-xl border border-[#00D9FF]/30 bg-[#060B18] px-3 py-1 font-mono text-sm font-bold text-[#00D9FF]">
                    {inv.breakdown.overallScore}%
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono uppercase text-[#10B981]">
                    {inv.status === 'recovered' ? (
                      <PackageCheck className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {inv.status.replace(/_/g, ' ')}
                  </span>
                  <Link
                    to={`/investigations/${inv.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#00D9FF] hover:underline"
                  >
                    Open Investigation Room <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lost & Found Lists + QR Tags */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC] flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
            Lost Reports ({lostReports.length})
          </h2>
          {lostReports.length === 0 ? (
            <p className="text-xs text-slate-400">No lost reports match the current filter.</p>
          ) : (
            <div className="space-y-3">
              {lostReports.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#060B18] p-3.5"
                >
                  <div>
                    <p className="font-mono text-[11px] text-[#8B5CF6]">{r.caseId}</p>
                    <p className="text-sm font-semibold text-[#F8FAFC]">{r.itemName}</p>
                    <p className="text-xs text-slate-400">{r.location.label}</p>
                  </div>
                  <RecoveryQrTag caseId={r.caseId} itemName={r.itemName} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            Found Reports ({foundReports.length})
          </h2>
          {foundReports.length === 0 ? (
            <p className="text-xs text-slate-400">No found reports match the current filter.</p>
          ) : (
            <div className="space-y-3">
              {foundReports.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-800 bg-[#060B18] p-3.5 text-xs"
                >
                  <div className="flex justify-between">
                    <span className="font-mono text-[#10B981]">{r.caseId}</span>
                    <span className="font-mono uppercase text-slate-400">{r.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">{r.itemName}</p>
                  <p className="mt-0.5 text-slate-400">{r.location.label}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Spatial Map & Heatmap */}
      <CampusMap points={mapPoints} />
    </div>
  );
}
