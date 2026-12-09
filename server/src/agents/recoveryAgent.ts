import crypto from 'node:crypto';
import { config } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type {
  AgentEvent,
  AppNotification,
  FoundReport,
  Investigation,
  RecoveryRecord
} from '../schemas/domain.js';
import type { IRepository } from '../services/repository.js';
import { generateSecureHandoverCode, verifyHandoverCodeHash } from '../utils/security.js';

const SAFE_HANDOVER_LOCATIONS: Record<FoundReport['custodyStatus'], string> = {
  campus_security: 'Main Campus Security Desk (24/7 CCTV Monitored)',
  lost_and_found_desk: 'Central Student Services Lost & Found Office',
  police_station: 'Local Police Helpdesk / Civic Lost Property Counter',
  with_finder: 'Library Main Atrium Helpdesk (Public Monitored Zone)'
};

/**
 * Creates an in-app notification with deterministic deduplication key so
 * the same event never spams a user twice.
 */
export async function dispatchUniqueNotification(
  repo: IRepository,
  params: {
    userUid: string;
    dedupKey: string;
    type: AppNotification['type'];
    title: string;
    message: string;
    relatedInvestigationId?: string;
    isDemo: boolean;
  }
): Promise<AppNotification | null> {
  return repo.createNotificationIfUnique({
    id: `ntf-${crypto.randomUUID()}`,
    userUid: params.userUid,
    dedupKey: params.dedupKey,
    type: params.type,
    title: params.title,
    message: params.message,
    relatedInvestigationId: params.relatedInvestigationId,
    read: false,
    isDemo: params.isDemo,
    createdAt: new Date().toISOString()
  });
}

export interface ScheduleHandoverResult {
  recovery: RecoveryRecord;
  plainHandoverCode: string;
  event: AgentEvent;
}

/**
 * Recovery Coordinator Agent: recommends a safe public handover point, generates
 * a cryptographically secure, short-lived, single-use handover code, and notifies both parties.
 */
export async function scheduleSecureHandover(
  repo: IRepository,
  investigation: Investigation,
  foundReport: FoundReport
): Promise<ScheduleHandoverResult> {
  const start = Date.now();
  const existing = await repo.getRecoveryByInvestigation(investigation.id);
  if (existing && !existing.used && Date.parse(existing.expiresAt) > Date.now()) {
    return {
      recovery: existing,
      plainHandoverCode: existing.handoverCodePreview || 'ALREADY_ISSUED',
      event: {
        id: `evt-rec-sched-${Date.now()}`,
        agent: 'RecoveryCoordinator',
        status: 'completed',
        summary: `Active handover session ready at ${existing.recommendedLocation}.`,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - start,
        mode: 'deterministic'
      }
    };
  }

  const { plainCode, codeHash } = generateSecureHandoverCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.handoverCodeTtlMinutes * 60 * 1000).toISOString();
  const recommendedLocation =
    SAFE_HANDOVER_LOCATIONS[foundReport.custodyStatus] ||
    'Campus Security Office — Main Gate';

  const recovery: RecoveryRecord = {
    id: `rec-${crypto.randomUUID()}`,
    investigationId: investigation.id,
    caseId: investigation.caseId,
    ownerUid: investigation.ownerUid,
    finderUid: investigation.finderUid,
    recommendedLocation,
    handoverCodeHash: codeHash,
    handoverCodePreview: plainCode,
    expiresAt,
    used: false,
    isDemo: investigation.isDemo,
    createdAt: now.toISOString()
  };

  await repo.createRecovery(recovery);
  await repo.updateInvestigation(investigation.id, { status: 'approved_for_handover' });

  await dispatchUniqueNotification(repo, {
    userUid: investigation.ownerUid,
    dedupKey: `handover:${investigation.id}:${recovery.id}:owner`,
    type: 'handover_scheduled',
    title: 'Ownership Verified — Handover Ready',
    message: `Case ${investigation.caseId} approved! Present single-use code ${plainCode} at ${recommendedLocation}.`,
    relatedInvestigationId: investigation.id,
    isDemo: investigation.isDemo
  });

  await dispatchUniqueNotification(repo, {
    userUid: investigation.finderUid,
    dedupKey: `handover:${investigation.id}:${recovery.id}:finder`,
    type: 'handover_scheduled',
    title: 'Handover Scheduled',
    message: `Case ${investigation.caseId} verified. Meet at ${recommendedLocation} and confirm the owner's handover code.`,
    relatedInvestigationId: investigation.id,
    isDemo: investigation.isDemo
  });

  return {
    recovery,
    plainHandoverCode: plainCode,
    event: {
      id: `evt-rec-sched-${Date.now()}`,
      agent: 'RecoveryCoordinator',
      status: 'completed',
      summary: `Generated single-use handover code expiring in ${config.handoverCodeTtlMinutes}m at ${recommendedLocation}.`,
      timestamp: now.toISOString(),
      durationMs: Date.now() - start,
      mode: 'deterministic'
    }
  };
}

export interface ConfirmRecoveryResult {
  recovery: RecoveryRecord;
  event: AgentEvent;
}

/**
 * Confirms item handover using constant-time hash comparison, enforcing
 * single-use and expiration checks.
 */
export async function confirmItemRecovery(
  repo: IRepository,
  investigation: Investigation,
  actorUid: string,
  submittedCode: string,
  nowMs = Date.now()
): Promise<ConfirmRecoveryResult> {
  const start = Date.now();
  const recovery = await repo.getRecoveryByInvestigation(investigation.id);
  if (!recovery) {
    throw new AppError(404, 'No handover record found for this investigation.', 'HANDOVER_NOT_FOUND');
  }
  if (recovery.used) {
    throw new AppError(400, 'Handover code has already been used.', 'HANDOVER_ALREADY_USED');
  }
  if (nowMs > Date.parse(recovery.expiresAt)) {
    throw new AppError(400, 'Handover code has expired. Please generate a new handover code.', 'HANDOVER_EXPIRED');
  }
  if (!verifyHandoverCodeHash(submittedCode, recovery.handoverCodeHash)) {
    throw new AppError(400, 'Invalid handover verification code.', 'INVALID_HANDOVER_CODE');
  }

  const recoveredAt = new Date(nowMs).toISOString();
  const updated = await repo.updateRecovery(recovery.id, {
    used: true,
    handoverCodePreview: undefined,
    recoveredAt,
    confirmedByUid: actorUid
  });

  if (!updated) {
    throw new Error('Failed to update recovery record.');
  }

  await repo.updateInvestigation(investigation.id, { status: 'recovered' });
  await repo.updateLostReport(investigation.lostReportId, { status: 'recovered' });
  await repo.updateFoundReport(investigation.foundReportId, { status: 'recovered' });

  await dispatchUniqueNotification(repo, {
    userUid: investigation.ownerUid,
    dedupKey: `recovered:${investigation.id}:owner`,
    type: 'item_recovered',
    title: 'Item Successfully Recovered!',
    message: `Case ${investigation.caseId} is officially closed and marked recovered.`,
    relatedInvestigationId: investigation.id,
    isDemo: investigation.isDemo
  });

  await dispatchUniqueNotification(repo, {
    userUid: investigation.finderUid,
    dedupKey: `recovered:${investigation.id}:finder`,
    type: 'item_recovered',
    title: 'Recovery Confirmed — Thank You!',
    message: `Case ${investigation.caseId} handover confirmed and recorded.`,
    relatedInvestigationId: investigation.id,
    isDemo: investigation.isDemo
  });

  return {
    recovery: updated,
    event: {
      id: `evt-rec-done-${Date.now()}`,
      agent: 'RecoveryCoordinator',
      status: 'completed',
      summary: `Single-use handover code verified; case ${investigation.caseId} marked RECOVERED.`,
      timestamp: recoveredAt,
      durationMs: Date.now() - start,
      mode: 'deterministic'
    }
  };
}
