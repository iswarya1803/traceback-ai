import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  PackageCheck,
  Play,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import type {
  AppNotification,
  ClaimRecord,
  FoundReport,
  Investigation,
  LostReport,
  RecoveryRecord
} from '../types/api';

interface DemoResult {
  demoMode: boolean;
  message: string;
  investigation: Investigation;
  lostReport: LostReport;
  foundReportPublic: FoundReport;
  suspiciousClaim: ClaimRecord;
  genuineClaim: ClaimRecord;
  handoverCodeIssued: string;
  recovery: RecoveryRecord;
  ownerNotifications: AppNotification[];
}

export function DemoPage() {
  const [result, setResult] = useState<DemoResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resetNote, setResetNote] = useState('');

  async function runDemo() {
    setBusy(true);
    setError('');
    setResetNote('');
    try {
      const res = await apiFetch<DemoResult>('/api/demo/run', { method: 'POST' });
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/demo/reset', { method: 'POST' });
      setResult(null);
      setResetNote('Synthetic demo records cleared cleanly.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1 font-mono text-xs text-[#E9D5FF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Isolated Synthetic Hackathon Demo
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-[#F8FAFC]">
              Campus Backpack Recovery — Live Agent Walkthrough
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Watch TraceBack AI execute the complete end-to-end detective workflow: Lost backpack
              near Central Library → Found report → Multi-agent matching → Owner notification →
              Suspicious claimant flagged → Genuine owner verified → Cryptographic handover →
              Recovery.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={runDemo}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00D9FF] px-5 py-2.5 text-sm font-semibold text-[#060B18] shadow-glow hover:bg-[#33E1FF] disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Investigating...' : 'Run Full Investigation Demo'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={resetDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#060B18] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-rose-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Demo
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
        {resetNote && (
          <div role="status" className="mt-4 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-xs text-[#10B981]">
            {resetNote}
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-6">
          {/* Action link to Signature Investigation Room */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#00D9FF]/40 bg-[#00D9FF]/10 p-5">
            <div>
              <p className="font-mono text-xs uppercase text-[#00D9FF]">
                Investigation Complete • {result.investigation.caseId}
              </p>
              <p className="mt-1 text-base font-semibold text-[#F8FAFC]">
                Match Score: {result.investigation.breakdown.overallScore}/100 (
                {result.investigation.breakdown.band.replace('_', ' ')}) • Status:{' '}
                <span className="text-[#10B981] uppercase">{result.investigation.status}</span>
              </p>
            </div>
            <Link
              to={`/investigations/${result.investigation.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00D9FF] px-5 py-2.5 text-sm font-semibold text-[#060B18]"
            >
              Inspect in Live Investigation Room <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Step-by-Step Story Cards */}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-[#8B5CF6]">1. LOST &amp; FOUND INTAKE</span>
              <h2 className="mt-2 font-display text-base font-semibold text-[#F8FAFC]">
                {result.lostReport.itemName}
              </h2>
              <p className="mt-2 text-xs text-slate-300">
                Lost at {result.lostReport.location.label}. Found 65m away at{' '}
                {result.foundReportPublic.location.label}.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-amber-300">2. SUSPICIOUS CLAIM BLOCKED</span>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <AlertTriangle className="h-4 w-4 text-amber-300" />
                {result.suspiciousClaim.claimantName}
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Status: <strong className="text-amber-300">{result.suspiciousClaim.status}</strong>{' '}
                (Alignment: {result.suspiciousClaim.lastEvaluation?.alignmentScore}/100).
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-[#10B981]">3. GENUINE OWNER VERIFIED</span>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                {result.genuineClaim.claimantName}
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Alignment: {result.genuineClaim.lastEvaluation?.alignmentScore}/100. Finder
                approved ownership.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-[#00D9FF]">4. CRYPTOGRAPHIC HANDOVER</span>
              <div className="mt-2 flex items-center gap-2 font-mono text-base font-bold text-[#00D9FF]">
                <KeyRound className="h-4 w-4" />
                {result.handoverCodeIssued}
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Location: {result.recovery.recommendedLocation}
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-[#10B981]">5. RECOVERY CONFIRMED</span>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#10B981]">
                <PackageCheck className="h-4 w-4" />
                Single-Use Code Consumed
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Recovered at:{' '}
                {result.recovery.recoveredAt
                  ? new Date(result.recovery.recoveredAt).toLocaleTimeString()
                  : 'Confirmed'}
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="font-mono text-xs text-[#00D9FF]">6. OWNER NOTIFICATIONS</span>
              <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">
                {result.ownerNotifications.length} Deduplicated Alerts
              </p>
              <ul className="mt-2 space-y-1 text-xs text-slate-300">
                {result.ownerNotifications.map((n) => (
                  <li key={n.id}>• {n.title}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
