import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bot, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import type { AgentEvent, ClaimRecord, FoundReport, Investigation, LostReport, RecoveryRecord } from '../types/api';

interface AdminOverview {
  lostReports: LostReport[];
  foundReports: FoundReport[];
  investigations: Investigation[];
  suspiciousClaims: ClaimRecord[];
  pendingClaims: ClaimRecord[];
  recoveries: RecoveryRecord[];
  agentLogs: Array<AgentEvent & { caseId: string; investigationId: string }>;
}

export function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverview>('/api/dashboard/admin/overview');
      setData(res);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function decideClaim(investigationId: string, claimId: string, approve: boolean) {
    setStatusMessage('');
    try {
      const endpoint = approve ? 'approve' : 'reject';
      await apiFetch(`/api/investigations/${investigationId}/${endpoint}`, {
        method: 'POST',
        body: JSON.stringify({
          claimId,
          notes: approve ? 'Manually approved by administrator.' : 'Rejected by administrator.'
        })
      });
      setStatusMessage(`Claim ${claimId} ${approve ? 'approved' : 'rejected'}.`);
      await loadOverview();
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div role="alert" className="glass-panel rounded-2xl p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" aria-hidden="true" />
          <h1 className="mt-3 font-display text-xl font-bold text-[#F8FAFC]">Admin Access Error</h1>
          <p className="mt-2 text-sm text-slate-300">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-400">
        Loading Administrator Command Center...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-[#8B5CF6]">
          Administrator Governance
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F8FAFC]">
          Security &amp; Audit Console
        </h1>
      </div>

      {statusMessage && (
        <div role="status" className="rounded-xl border border-[#00D9FF]/40 bg-[#00D9FF]/10 p-3 text-xs text-[#F8FAFC]">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Reports (L / F)</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
            {data.lostReports.length} / {data.foundReports.length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Suspicious Claims</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-300">
            {data.suspiciousClaims.length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Pending Reviews</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#00D9FF]">
            {data.pendingClaims.length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Completed Recoveries</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#10B981]">
            {data.recoveries.filter((r) => r.used).length}
          </p>
        </div>
      </div>

      {/* Suspicious & Pending Claims */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F8FAFC] flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-300" aria-hidden="true" />
          Suspicious Claims &amp; Manual Ownership Review
        </h2>
        {[...data.suspiciousClaims, ...data.pendingClaims].length === 0 ? (
          <p className="text-xs text-slate-400">No suspicious or pending claims at this time.</p>
        ) : (
          <div className="space-y-3">
            {[...data.suspiciousClaims, ...data.pendingClaims].map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#060B18] p-4 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#F8FAFC]">
                    {c.claimantName} • <span className="font-mono text-[#00D9FF]">{c.caseId}</span>
                  </p>
                  <p className="mt-1 text-slate-400">
                    Status: {c.status} | Attempts: {c.attemptCount}/{c.maxAttempts}
                  </p>
                  {c.lastEvaluation && (
                    <p className="mt-1 text-slate-300">{c.lastEvaluation.summary}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/investigations/${c.investigationId}`}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200"
                  >
                    Inspect Case
                  </Link>
                  <button
                    type="button"
                    onClick={() => decideClaim(c.investigationId, c.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#060B18]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => decideClaim(c.investigationId, c.id, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Agent Activity Logs */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="font-display text-lg font-semibold text-[#F8FAFC] flex items-center gap-2">
          <Bot className="h-5 w-5 text-[#00D9FF]" aria-hidden="true" />
          Autonomous Agent Audit Logs
        </h2>
        <div className="mt-4 max-h-80 overflow-y-auto space-y-2">
          {data.agentLogs.map((log) => (
            <div
              key={`${log.investigationId}-${log.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#060B18] px-3.5 py-2 text-xs"
            >
              <div>
                <span className="font-mono text-[#8B5CF6]">{log.caseId}</span>{' '}
                <span className="font-mono font-semibold text-[#00D9FF]">[{log.agent}]</span>{' '}
                <span className="text-slate-300">{log.summary}</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {log.mode} • {log.durationMs}ms
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
