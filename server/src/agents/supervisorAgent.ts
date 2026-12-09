import crypto from 'node:crypto';
import { config } from '../config/env.js';
import type {
  AgentEvent,
  FoundReport,
  Investigation,
  LostReport
} from '../schemas/domain.js';
import type { IRepository } from '../services/repository.js';
import { generateCaseId } from '../utils/security.js';
import { runLocationTimelineAgent } from './locationTimelineAgent.js';
import { runMatchingDetective } from './matchingAgent.js';
import { dispatchUniqueNotification } from './recoveryAgent.js';
import { runSemanticDetective } from './semanticAgent.js';
import { runVisionDetective } from './visionAgent.js';

const MAX_DATE_WINDOW_DAYS = 90;

/**
 * Candidate pre-filtering before invoking expensive multimodal AI:
 * 1. Matches category (or 'other' wildcard)
 * 2. Excludes already recovered/closed items
 * 3. Ensures reports are within 90 days and same demo isolation boundary
 */
export function isCompatibleCandidate(lost: LostReport, found: FoundReport): boolean {
  if (lost.isDemo !== found.isDemo) return false;
  if (lost.status === 'recovered' || lost.status === 'closed') return false;
  if (found.status === 'recovered' || found.status === 'closed') return false;

  if (lost.category !== found.category && lost.category !== 'other' && found.category !== 'other') {
    return false;
  }

  const lostMs = Date.parse(lost.lostAt);
  const foundMs = Date.parse(found.foundAt);
  if (!Number.isNaN(lostMs) && !Number.isNaN(foundMs)) {
    const diffDays = Math.abs(foundMs - lostMs) / (1000 * 60 * 60 * 24);
    if (diffDays > MAX_DATE_WINDOW_DAYS) return false;
  }

  return true;
}

/**
 * Supervisor Agent: orchestrates Vision, Semantic, Location/Timeline, Matching,
 * and Notification pipelines across a pair of lost & found reports with error
 * isolation, retries, and deduplicated notifications.
 */
export async function investigatePair(
  repo: IRepository,
  lost: LostReport,
  found: FoundReport
): Promise<Investigation> {
  const existing = await repo.findInvestigationByPair(lost.id, found.id);
  if (existing) {
    return existing;
  }

  const supervisorStart = Date.now();
  const events: AgentEvent[] = [
    {
      id: `evt-sup-start-${Date.now()}`,
      agent: 'Supervisor',
      status: 'running',
      summary: `Opened investigation pairing ${lost.caseId} with ${found.caseId}.`,
      timestamp: new Date().toISOString(),
      durationMs: 1,
      mode: 'deterministic'
    }
  ];

  // Execute specialized agents in parallel where independent
  const [visionOut, semanticOut] = await Promise.all([
    runVisionDetective(lost, found),
    runSemanticDetective(lost, found)
  ]);
  const locTimeOut = runLocationTimelineAgent(lost, found);

  events.push(visionOut.event, semanticOut.event, locTimeOut.event);

  const matchingOut = runMatchingDetective({
    imageScore: visionOut.score,
    descriptionScore: semanticOut.comparison.similarityScore,
    locationScore: locTimeOut.location.score,
    timeScore: locTimeOut.timeline.score,
    visionComparison: visionOut.comparison,
    semanticComparison: semanticOut.comparison,
    locationResult: locTimeOut.location,
    timelineResult: locTimeOut.timeline
  });
  events.push(matchingOut.event);

  const overall = matchingOut.breakdown.overallScore;
  const isCandidate = overall >= config.thresholds.possibleCandidate && locTimeOut.timeline.compatible;

  const status: Investigation['status'] = locTimeOut.timeline.impossibleTimeline
    ? 'escalated'
    : isCandidate
      ? 'matched'
      : 'analyzing';

  const aiMode: Investigation['aiMode'] =
    visionOut.mode === 'gemini' || semanticOut.mode === 'gemini' ? 'gemini' : 'simulation';

  events.push({
    id: `evt-sup-done-${Date.now()}`,
    agent: 'Supervisor',
    status: locTimeOut.timeline.impossibleTimeline ? 'warning' : 'completed',
    summary: isCandidate
      ? `Candidate threshold met (${overall}/100). Dispatched deduplicated match notifications.`
      : `Completed assessment (${overall}/100). Monitoring for stronger candidates.`,
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - supervisorStart,
    mode: 'deterministic'
  });

  const now = new Date().toISOString();
  const investigation: Investigation = {
    id: `inv-${crypto.randomUUID()}`,
    caseId: generateCaseId('INV'),
    lostReportId: lost.id,
    foundReportId: found.id,
    ownerUid: lost.reporterUid,
    finderUid: found.finderUid,
    status,
    breakdown: matchingOut.breakdown,
    explanation: matchingOut.explanation,
    matchingTraits: matchingOut.matchingTraits,
    conflictingTraits: matchingOut.conflictingTraits,
    distanceMeters: locTimeOut.location.distanceMeters,
    timelineCompatible: locTimeOut.timeline.compatible,
    timelineDetail: locTimeOut.timeline.summary,
    evidenceNodes: matchingOut.evidenceNodes,
    agentEvents: events,
    aiMode,
    isDemo: lost.isDemo || found.isDemo,
    createdAt: now,
    updatedAt: now
  };

  await repo.createInvestigation(investigation);

  if (isCandidate) {
    await repo.updateLostReport(lost.id, { status: 'matched' });
    await repo.updateFoundReport(found.id, { status: 'matched' });

    await dispatchUniqueNotification(repo, {
      userUid: lost.reporterUid,
      dedupKey: `match:${lost.id}:${found.id}:owner`,
      type: 'potential_match',
      title: `Potential Match Found (${overall}% similarity)`,
      message: `TraceBack AI linked your lost "${lost.itemName}" with found item ${found.caseId} near ${found.location.label}. Verify ownership to proceed.`,
      relatedInvestigationId: investigation.id,
      isDemo: investigation.isDemo
    });

    await dispatchUniqueNotification(repo, {
      userUid: found.finderUid,
      dedupKey: `match:${lost.id}:${found.id}:finder`,
      type: 'potential_match',
      title: `Potential Owner Match (${overall}% similarity)`,
      message: `Your found "${found.itemName}" (${found.caseId}) matches a lost report (${lost.caseId}). Ownership verification is pending.`,
      relatedInvestigationId: investigation.id,
      isDemo: investigation.isDemo
    });
  }

  return investigation;
}

/**
 * Triggers autonomous investigation across all compatible candidate reports
 * whenever a new lost report is submitted.
 */
export async function triggerInvestigationForLostReport(
  repo: IRepository,
  lost: LostReport
): Promise<Investigation[]> {
  const foundCandidates = await repo.listFoundReports({
    category: lost.category === 'other' ? undefined : lost.category,
    limit: 50
  });
  const compatible = foundCandidates.filter((f) => isCompatibleCandidate(lost, f));
  const results: Investigation[] = [];
  for (const found of compatible) {
    try {
      const inv = await investigatePair(repo, lost, found);
      results.push(inv);
    } catch (error) {
      console.error(`[Supervisor] Failed pair ${lost.id} <-> ${found.id}:`, (error as Error).message);
    }
  }
  return results;
}

/**
 * Triggers autonomous investigation across all compatible lost reports
 * whenever a new found report is submitted.
 */
export async function triggerInvestigationForFoundReport(
  repo: IRepository,
  found: FoundReport
): Promise<Investigation[]> {
  const lostCandidates = await repo.listLostReports({
    category: found.category === 'other' ? undefined : found.category,
    limit: 50
  });
  const compatible = lostCandidates.filter((l) => isCompatibleCandidate(l, found));
  const results: Investigation[] = [];
  for (const lost of compatible) {
    try {
      const inv = await investigatePair(repo, lost, found);
      results.push(inv);
    } catch (error) {
      console.error(`[Supervisor] Failed pair ${lost.id} <-> ${found.id}:`, (error as Error).message);
    }
  }
  return results;
}
