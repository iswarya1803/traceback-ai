import crypto from 'node:crypto';
import { config } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type {
  AgentEvent,
  ClaimRecord,
  FoundReport,
  Investigation,
  VerificationEvaluationResult,
  VerificationQuestion
} from '../schemas/domain.js';
import { getAIProvider, type AIMode } from '../services/geminiClient.js';
import type { IRepository } from '../services/repository.js';
import { containsSensitiveCredentialRequest, sanitizeUntrustedText } from '../utils/security.js';

export interface InitiateClaimOutput {
  claim: ClaimRecord;
  event: AgentEvent;
}

/**
 * Ownership Verification Agent: creates a verification challenge grounded exclusively
 * in the finder's confidential `privateDetails`, never exposing answers or asking
 * for sensitive credentials (passwords, PINs, card numbers).
 */
export async function initiateOwnershipVerification(
  repo: IRepository,
  investigation: Investigation,
  foundReport: FoundReport,
  claimant: { uid: string; displayName: string }
): Promise<InitiateClaimOutput> {
  const start = Date.now();
  const existing = await repo.findClaimByInvestigationAndUser(investigation.id, claimant.uid);
  if (existing) {
    return {
      claim: existing,
      event: {
        id: `evt-ver-init-${Date.now()}`,
        agent: 'OwnershipVerifier',
        status: 'completed',
        summary: 'Loaded existing ownership verification challenge.',
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - start,
        mode: 'deterministic'
      }
    };
  }

  const ai = getAIProvider();
  const generated = await ai.generateVerificationQuestions({
    itemName: foundReport.itemName,
    category: foundReport.category,
    privateDetails: foundReport.privateDetails
  });

  const safeQuestions: VerificationQuestion[] = generated.data.questions
    .filter((q) => !containsSensitiveCredentialRequest(q.prompt))
    .map((q) => ({
      id: q.id,
      prompt: q.prompt,
      evidenceHintKey: q.evidenceHintKey
    }));

  const now = new Date().toISOString();
  const claim: ClaimRecord = {
    id: `clm-${crypto.randomUUID()}`,
    investigationId: investigation.id,
    caseId: investigation.caseId,
    claimantUid: claimant.uid,
    claimantName: claimant.displayName,
    questions: safeQuestions,
    attemptCount: 0,
    maxAttempts: config.maxVerificationAttempts,
    status: 'awaiting_answers',
    attempts: [],
    isDemo: investigation.isDemo,
    createdAt: now,
    updatedAt: now
  };

  await repo.createClaim(claim);
  await repo.updateInvestigation(investigation.id, { status: 'verification_pending' });

  return {
    claim,
    event: {
      id: `evt-ver-init-${Date.now()}`,
      agent: 'OwnershipVerifier',
      status: 'completed',
      summary: `Generated ${safeQuestions.length} confidential-evidence verification question(s).`,
      timestamp: now,
      durationMs: Date.now() - start,
      mode: generated.mode
    }
  };
}

export interface EvaluateClaimOutput {
  claim: ClaimRecord;
  evaluation: VerificationEvaluationResult;
  mode: AIMode;
  event: AgentEvent;
}

/**
 * Evaluates claimant answers against private finder evidence while enforcing
 * maximum verification attempts, suspicious-claim flagging, and NEVER revealing
 * correct answers or auto-approving without finder/admin confirmation.
 */
export async function evaluateOwnershipClaim(
  repo: IRepository,
  claim: ClaimRecord,
  foundReport: FoundReport,
  input: {
    answers: Array<{ questionId: string; answer: string }>;
    supportingNotes: string;
  }
): Promise<EvaluateClaimOutput> {
  const start = Date.now();

  if (claim.status === 'approved' || claim.status === 'rejected') {
    throw new AppError(400, `Claim is already finalized with status "${claim.status}".`, 'CLAIM_FINALIZED');
  }
  if (claim.attemptCount >= claim.maxAttempts) {
    throw new AppError(
      400,
      'Maximum verification attempts exceeded. Escalated for manual administrator review.',
      'MAX_ATTEMPTS_EXCEEDED'
    );
  }

  const sanitizedAnswers = input.answers.map((a) => ({
    questionId: a.questionId,
    answer: sanitizeUntrustedText(a.answer, 600)
  }));
  const sanitizedNotes = sanitizeUntrustedText(input.supportingNotes, 800);

  const ai = getAIProvider();
  const evalMeta = await ai.evaluateVerificationAnswers({
    itemName: foundReport.itemName,
    privateDetails: foundReport.privateDetails,
    questions: claim.questions.map((q) => ({ id: q.id, prompt: q.prompt })),
    answers: sanitizedAnswers,
    supportingNotes: sanitizedNotes
  });

  const nextAttempt = claim.attemptCount + 1;
  const evaluation = evalMeta.data;

  // Never auto-approve ownership based solely on AI score; require finder or admin confirmation.
  let nextStatus: ClaimRecord['status'] = 'under_review';
  if (evaluation.suspiciousIndicators.length >= 2 || (nextAttempt >= claim.maxAttempts && evaluation.alignmentScore < 65)) {
    nextStatus = 'suspicious_flagged';
  } else if (evaluation.recommendation === 'request_more_evidence' && nextAttempt < claim.maxAttempts) {
    nextStatus = 'additional_evidence_requested';
  } else if (evaluation.recommendation === 'escalate_admin') {
    nextStatus = 'suspicious_flagged';
  }

  const attemptRecord = {
    attemptNumber: nextAttempt,
    submittedAt: new Date().toISOString(),
    answers: sanitizedAnswers,
    supportingNotes: sanitizedNotes,
    evaluation
  };

  const updatedClaim = await repo.updateClaim(claim.id, {
    attemptCount: nextAttempt,
    status: nextStatus,
    lastEvaluation: evaluation,
    attempts: [...claim.attempts, attemptRecord]
  });

  if (!updatedClaim) {
    throw new Error('Failed to persist updated claim verification attempt.');
  }

  return {
    claim: updatedClaim,
    evaluation,
    mode: evalMeta.mode,
    event: {
      id: `evt-ver-eval-${Date.now()}`,
      agent: 'OwnershipVerifier',
      status: nextStatus === 'suspicious_flagged' ? 'warning' : 'completed',
      summary: `Attempt ${nextAttempt}/${claim.maxAttempts}: alignment ${evaluation.alignmentScore}/100 -> ${nextStatus}.`,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      mode: evalMeta.mode
    }
  };
}
