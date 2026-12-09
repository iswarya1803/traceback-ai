import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  KeyRound,
  Lock,
  MapPin,
  PackageCheck,
  ShieldAlert,
  Sparkles,
  XCircle
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiFetch } from '../services/apiClient';
import type {
  ClaimRecord,
  EvidenceNode,
  FoundReport,
  Investigation,
  LostReport,
  RecoveryRecord
} from '../types/api';

interface RoomData {
  investigation: Investigation;
  lostReport: LostReport | null;
  foundReport: FoundReport | null;
  claims: ClaimRecord[];
  recovery: RecoveryRecord | null;
}

export function InvestigationRoomPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<RoomData | null>(null);
  const [selectedNode, setSelectedNode] = useState<EvidenceNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Verification interaction state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [supportingNotes, setSupportingNotes] = useState('');
  const [handoverInput, setHandoverInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  const loadRoom = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiFetch<RoomData>(`/api/investigations/${id}`);
      setData(res);
      if (res.investigation.evidenceNodes.length > 0 && !selectedNode) {
        setSelectedNode(res.investigation.evidenceNodes[0] ?? null);
      }
      setError('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id, selectedNode]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  async function handleStartVerification() {
    if (!id) return;
    setActionBusy(true);
    setActionMessage('');
    try {
      await apiFetch(`/api/investigations/${id}/claims`, { method: 'POST' });
      await loadRoom();
      setActionMessage('Ownership verification challenge generated from confidential finder evidence.');
    } catch (err) {
      setActionMessage((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSubmitAnswers(claim: ClaimRecord) {
    if (!id) return;
    setActionBusy(true);
    setActionMessage('');
    try {
      const payload = {
        answers: claim.questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] || ''
        })),
        supportingNotes
      };
      const res = await apiFetch<{ claim: ClaimRecord; evaluation: { summary: string } }>(
        `/api/investigations/${id}/claims/verify`,
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      );
      setActionMessage(res.evaluation.summary);
      await loadRoom();
    } catch (err) {
      setActionMessage((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleApproveClaim(claimId: string) {
    if (!id) return;
    setActionBusy(true);
    setActionMessage('');
    try {
      const res = await apiFetch<{ handoverCode: string }>(`/api/investigations/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ claimId, notes: 'Approved after evidence verification.' })
      });
      setActionMessage(`Claim approved! Single-use handover code issued: ${res.handoverCode}`);
      await loadRoom();
    } catch (err) {
      setActionMessage((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRejectClaim(claimId: string) {
    if (!id) return;
    setActionBusy(true);
    setActionMessage('');
    try {
      await apiFetch(`/api/investigations/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ claimId, notes: 'Confidential evidence mismatch.' })
      });
      setActionMessage('Claim rejected.');
      await loadRoom();
    } catch (err) {
      setActionMessage((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmRecovery() {
    if (!id) return;
    setActionBusy(true);
    setActionMessage('');
    try {
      await apiFetch(`/api/investigations/${id}/recover`, {
        method: 'POST',
        body: JSON.stringify({ handoverCode: handoverInput })
      });
      setActionMessage('Handover code verified! Item officially marked RECOVERED.');
      await loadRoom();
    } catch (err) {
      setActionMessage((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-400">
        Loading Live AI Investigation Room...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div role="alert" className="glass-panel rounded-2xl p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" aria-hidden="true" />
          <h1 className="mt-3 font-display text-xl font-bold text-[#F8FAFC]">
            Unable to Open Investigation
          </h1>
          <p className="mt-2 text-sm text-slate-300">{error || 'Investigation not found.'}</p>
        </div>
      </div>
    );
  }

  const { investigation: inv, lostReport, foundReport, claims, recovery } = data;
  const myClaim = claims.find((c) => c.claimantUid === user?.uid);
  const canModerate = Boolean(user && (user.role === 'admin' || user.uid === inv.finderUid));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      {/* Header Banner */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-widest text-[#00D9FF]">
                Live AI Investigation Room
              </span>
              <span className="rounded-full border border-slate-700 bg-[#060B18] px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                {inv.caseId}
              </span>
              {inv.isDemo && (
                <span className="rounded-full bg-[#8B5CF6]/20 px-2.5 py-0.5 font-mono text-[11px] text-[#C4B5FD]">
                  Synthetic Demo Case
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-[#060B18] px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                <Cpu className="h-3 w-3 text-[#00D9FF]" aria-hidden="true" />
                {inv.aiMode === 'gemini' ? 'Gemini Multimodal' : 'Simulation Mode'}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl">
              {lostReport?.itemName ?? 'Lost Item'} ↔ {foundReport?.itemName ?? 'Found Item'}
            </h1>
            <p className="mt-1 text-sm text-slate-300">{inv.explanation}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-2xl border border-[#00D9FF]/35 bg-[#060B18] px-5 py-3 text-center">
              <p className="font-mono text-[11px] uppercase text-slate-400">Match Score</p>
              <p className="font-display text-3xl font-bold text-[#00D9FF]">
                {inv.breakdown.overallScore}
                <span className="text-base text-slate-400">/100</span>
              </p>
              <p className="font-mono text-[10px] uppercase text-[#10B981]">
                {inv.breakdown.band.replace('_', ' ')}
              </p>
            </div>
          </div>
        </div>

        {/* Recovery Celebration Banner */}
        {inv.status === 'recovered' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 p-4"
          >
            <div className="flex items-center gap-3">
              <PackageCheck className="h-8 w-8 text-[#10B981]" aria-hidden="true" />
              <div>
                <p className="font-display text-base font-bold text-[#F8FAFC]">
                  Case Closed — Item Successfully Recovered!
                </p>
                <p className="text-xs text-emerald-200">
                  TRACE verified the single-use handover code and archived the recovery record.
                </p>
              </div>
            </div>
            {recovery?.recoveredAt && (
              <span className="font-mono text-xs text-emerald-200">
                Confirmed: {new Date(recovery.recoveredAt).toLocaleString()}
              </span>
            )}
          </motion.div>
        )}
      </div>

      {/* Side-by-Side Evidence Comparison + Interactive Nodes */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lost Item Card */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-4">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#8B5CF6]">
            Lost Report • {lostReport?.caseId}
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
            {lostReport?.itemName}
          </h2>
          {lostReport?.imageDataUrl ? (
            <img
              src={lostReport.imageDataUrl}
              alt={`Lost ${lostReport.itemName}`}
              className="mt-3 h-44 w-full rounded-xl border border-slate-800 object-cover"
            />
          ) : (
            <div className="mt-3 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#060B18] text-xs text-slate-400">
              No photograph attached (weight redistributed)
            </div>
          )}
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Brand / Color</dt>
              <dd className="text-[#F8FAFC]">
                {lostReport?.brand} • {lostReport?.color}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Last Seen</dt>
              <dd className="text-right text-[#F8FAFC]">{lostReport?.location.label}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Lost Time</dt>
              <dd className="text-[#F8FAFC]">
                {lostReport ? new Date(lostReport.lostAt).toLocaleString() : '-'}
              </dd>
            </div>
          </dl>
          <p className="mt-3 rounded-xl bg-[#060B18] p-3 text-xs leading-relaxed text-slate-300">
            {lostReport?.description}
          </p>
        </section>

        {/* Interactive Evidence Graph & Breakdown */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-4 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#00D9FF]" aria-hidden="true" />
              Interactive Evidence Nodes
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Click any node to inspect agent evidence and conflicts.
            </p>

            {/* Animated Connection Beam */}
            <div className="my-4 flex items-center gap-2" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
              <div className="relative h-0.5 flex-1 overflow-hidden bg-slate-800">
                <motion.div
                  animate={{ x: ['-100%', '200%'] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                  className="h-full w-1/3 bg-gradient-to-r from-transparent via-[#00D9FF] to-transparent"
                />
              </div>
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            </div>

            <div className="space-y-2">
              {inv.evidenceNodes.map((node) => {
                const active = selectedNode?.id === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNode(node)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      active
                        ? 'border-[#00D9FF] bg-[#00D9FF]/15 text-[#F8FAFC]'
                        : 'border-slate-800 bg-[#060B18] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-medium">{node.label}</span>
                    <span
                      className={`font-mono font-semibold ${
                        node.isMatch ? 'text-[#10B981]' : 'text-amber-300'
                      }`}
                    >
                      {node.scoreImpact > 0 ? `${node.scoreImpact}/100` : 'Conflict'}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedNode && (
              <div className="mt-4 rounded-xl border border-[#00D9FF]/30 bg-[#060B18] p-3.5 text-xs">
                <p className="font-mono text-[11px] uppercase text-[#00D9FF]">
                  {selectedNode.label}
                </p>
                <p className="mt-1 leading-relaxed text-slate-200">{selectedNode.detail}</p>
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-800 pt-4 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Evidence Coverage</span>
              <span className="font-mono text-[#00D9FF]">
                {inv.breakdown.evidenceCoveragePercent}%
              </span>
            </div>
            <p className="mt-2 text-[11px] text-amber-200/80">
              {inv.breakdown.isHeuristicNotice}
            </p>
          </div>
        </section>

        {/* Found Item Card */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-4">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#10B981]">
            Found Report • {foundReport?.caseId}
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
            {foundReport?.itemName}
          </h2>
          {foundReport?.imageDataUrl ? (
            <img
              src={foundReport.imageDataUrl}
              alt={`Found ${foundReport.itemName}`}
              className="mt-3 h-44 w-full rounded-xl border border-slate-800 object-cover"
            />
          ) : (
            <div className="mt-3 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#060B18] text-xs text-slate-400">
              No photograph attached (weight redistributed)
            </div>
          )}
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Brand / Color</dt>
              <dd className="text-[#F8FAFC]">
                {foundReport?.brand} • {foundReport?.color}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Found Location</dt>
              <dd className="text-right text-[#F8FAFC]">{foundReport?.location.label}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Custody</dt>
              <dd className="font-mono text-[#10B981]">
                {foundReport?.custodyStatus.replace(/_/g, ' ')}
              </dd>
            </div>
          </dl>
          <p className="mt-3 rounded-xl bg-[#060B18] p-3 text-xs leading-relaxed text-slate-300">
            {foundReport?.description}
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-2 text-[11px] text-[#E9D5FF]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {foundReport?.privateDetails
              ? `Confidential Evidence (Finder/Admin Only): ${foundReport.privateDetails}`
              : 'Confidential identifying details are encrypted & hidden from claimants.'}
          </div>
        </section>
      </div>

      {/* Match Score Breakdown + Geo/Timeline + Agent Execution Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-2xl p-5 lg:col-span-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Weighted Match Breakdown
          </h2>
          {(['image', 'description', 'location', 'time'] as const).map((key) => {
            const comp = inv.breakdown.components[key];
            return (
              <div key={key} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="capitalize text-slate-300">
                    {key} (applied {(comp.weightApplied * 100).toFixed(0)}% / base{' '}
                    {(comp.configuredWeight * 100).toFixed(0)}%)
                  </span>
                  <span className="font-mono text-[#00D9FF]">
                    {comp.score !== null ? `${comp.score}/100` : 'Missing'}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#060B18]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00D9FF] to-[#8B5CF6]"
                    style={{ width: `${comp.score ?? 0}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#060B18] p-3">
              <span className="flex items-center gap-1.5 text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-[#00D9FF]" aria-hidden="true" />
                Distance
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                {inv.distanceMeters} m
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060B18] p-3">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Clock className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                Timeline
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                {inv.timelineCompatible ? 'Compatible' : 'Conflict'}
              </p>
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
            Real Agent Execution Timeline
          </h2>
          <ol className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {inv.agentEvents.map((evt) => (
              <li
                key={evt.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#060B18] p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#00D9FF]">{evt.agent}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {evt.mode}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{evt.summary}</p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {evt.durationMs}ms
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Ownership Verification & Secure Recovery Console */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F8FAFC] flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
              Secure Ownership Verification &amp; Recovery Console
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              AI evaluates confidential evidence alignment; finder or administrator holds final approval.
            </p>
          </div>

          {user && !myClaim && inv.status !== 'recovered' && user.uid !== inv.finderUid && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={handleStartVerification}
              className="rounded-xl bg-[#00D9FF] px-4 py-2 text-xs font-semibold text-[#060B18] hover:bg-[#33E1FF]"
            >
              Claim &amp; Start Verification
            </button>
          )}
        </div>

        {actionMessage && (
          <div role="status" className="rounded-xl border border-[#00D9FF]/40 bg-[#00D9FF]/10 p-3 text-xs text-[#F8FAFC]">
            {actionMessage}
          </div>
        )}

        {/* Claimant Answer Form */}
        {myClaim && myClaim.status !== 'approved' && myClaim.status !== 'rejected' && (
          <div className="rounded-xl border border-slate-700 bg-[#060B18] p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#00D9FF]">
                Verification Challenge (Attempt {myClaim.attemptCount}/{myClaim.maxAttempts})
              </span>
              <span className="font-mono text-slate-400">{myClaim.status}</span>
            </div>

            {myClaim.questions.map((q) => (
              <div key={q.id}>
                <label htmlFor={`q-${q.id}`} className="block text-xs font-medium text-slate-200">
                  {q.prompt}
                </label>
                <input
                  id={`q-${q.id}`}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Enter your confidential evidence answer..."
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1426] px-3.5 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
            ))}

            <div>
              <label htmlFor="supporting-notes" className="block text-xs font-medium text-slate-300">
                Additional Supporting Evidence (Optional)
              </label>
              <input
                id="supporting-notes"
                value={supportingNotes}
                onChange={(e) => setSupportingNotes(e.target.value)}
                placeholder="e.g., Purchase receipt or student ID initials"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1426] px-3.5 py-2 text-sm text-[#F8FAFC]"
              />
            </div>

            <button
              type="button"
              disabled={actionBusy || myClaim.attemptCount >= myClaim.maxAttempts}
              onClick={() => handleSubmitAnswers(myClaim)}
              className="rounded-xl bg-[#8B5CF6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9D75FA] disabled:opacity-40"
            >
              Submit Verification Evidence
            </button>
          </div>
        )}

        {/* Claims List for Review (Finder / Admin / Demo Inspection) */}
        {claims.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Submitted Ownership Claims</h3>
            {claims.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#060B18] p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F8FAFC]">{c.claimantName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                        c.status === 'approved'
                          ? 'bg-[#10B981]/20 text-[#10B981]'
                          : c.status === 'suspicious_flagged'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {c.status.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-slate-400">
                      Attempts: {c.attemptCount}/{c.maxAttempts}
                    </span>
                  </div>
                  {c.lastEvaluation && (
                    <p className="text-slate-300">
                      Alignment: <strong>{c.lastEvaluation.alignmentScore}/100</strong> —{' '}
                      {c.lastEvaluation.summary}
                    </p>
                  )}
                  {c.lastEvaluation && c.lastEvaluation.suspiciousIndicators.length > 0 && (
                    <p className="inline-flex items-center gap-1 text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {c.lastEvaluation.suspiciousIndicators.join(' • ')}
                    </p>
                  )}
                </div>

                {canModerate && c.status !== 'approved' && c.status !== 'rejected' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleApproveClaim(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 font-semibold text-[#060B18]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleRejectClaim(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Handover Code & Confirmation */}
        {recovery && (
          <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs uppercase text-[#10B981]">
                  Safe Public Handover Location
                </p>
                <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">
                  {recovery.recommendedLocation}
                </p>
              </div>
              {recovery.handoverCodePreview && !recovery.used && (
                <div className="rounded-xl border border-[#00D9FF]/40 bg-[#060B18] px-4 py-2 text-center">
                  <p className="font-mono text-[10px] text-slate-400">SINGLE-USE CODE</p>
                  <p className="font-mono text-lg font-bold text-[#00D9FF]">
                    {recovery.handoverCodePreview}
                  </p>
                </div>
              )}
            </div>

            {!recovery.used && canModerate && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <input
                  value={handoverInput}
                  onChange={(e) => setHandoverInput(e.target.value)}
                  placeholder="Enter owner's handover code (e.g. TB-XXXX-XXXX)"
                  aria-label="Handover verification code"
                  className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2 font-mono text-xs text-[#F8FAFC]"
                />
                <button
                  type="button"
                  disabled={actionBusy || !handoverInput.trim()}
                  onClick={handleConfirmRecovery}
                  className="rounded-xl bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#060B18] disabled:opacity-40"
                >
                  Confirm Handover &amp; Recover
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
