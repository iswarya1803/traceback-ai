import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  confirmItemRecovery,
  dispatchUniqueNotification,
  scheduleSecureHandover
} from '../agents/recoveryAgent.js';
import {
  evaluateOwnershipClaim,
  initiateOwnershipVerification
} from '../agents/verificationAgent.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { ConfirmHandoverSchema, SubmitClaimAnswersSchema } from '../schemas/domain.js';
import { getRepository } from '../services/repository.js';
import { sanitizeUntrustedText } from '../utils/security.js';
import { sanitizePublicFoundReport } from './reports.js';

export const investigationsRouter = Router();

const verificationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many verification attempts. Please wait before trying again.',
    code: 'RATE_LIMITED'
  }
});

investigationsRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const isDemoOnly = req.query.demo === 'true';

    if (!req.user && !isDemoOnly) {
      throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
    }

    const investigations = await repo.listInvestigations({
      userUid: req.user?.role === 'admin' || isDemoOnly ? undefined : req.user?.uid,
      isDemo: isDemoOnly ? true : undefined,
      limit: 50
    });

    res.json({ investigations });
  } catch (err) {
    next(err);
  }
});

investigationsRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const inv = await repo.getInvestigation(String(req.params.id));
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    const isAuthorized =
      inv.isDemo ||
      (req.user &&
        (req.user.role === 'admin' ||
          req.user.uid === inv.ownerUid ||
          req.user.uid === inv.finderUid));

    if (!isAuthorized) {
      throw new AppError(403, 'You do not have permission to view this investigation.', 'FORBIDDEN');
    }

    const [lostReport, foundReport, claims, recovery] = await Promise.all([
      repo.getLostReport(inv.lostReportId),
      repo.getFoundReport(inv.foundReportId),
      repo.listClaims({ investigationId: inv.id }),
      repo.getRecoveryByInvestigation(inv.id)
    ]);

    const canSeePrivateFound =
      req.user && (req.user.role === 'admin' || req.user.uid === foundReport?.finderUid);

    const safeRecovery = recovery
      ? {
          ...recovery,
          handoverCodePreview:
            req.user && (req.user.uid === inv.ownerUid || req.user.role === 'admin')
              ? recovery.handoverCodePreview
              : undefined
        }
      : null;

    res.json({
      investigation: inv,
      lostReport,
      foundReport: foundReport
        ? canSeePrivateFound
          ? foundReport
          : sanitizePublicFoundReport(foundReport)
        : null,
      claims,
      recovery: safeRecovery
    });
  } catch (err) {
    next(err);
  }
});

investigationsRouter.post('/:id/claims', authenticate, async (req, res, next) => {
  try {
    const repo = getRepository();
    const inv = await repo.getInvestigation(String(req.params.id));
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    const foundReport = await repo.getFoundReport(inv.foundReportId);
    if (!foundReport) {
      throw new AppError(404, 'Linked found report not found.', 'NOT_FOUND');
    }

    if (req.user!.uid === inv.finderUid && req.user!.role !== 'admin') {
      throw new AppError(403, 'The item finder cannot submit an ownership claim on their own report.', 'FORBIDDEN');
    }

    const result = await initiateOwnershipVerification(repo, inv, foundReport, {
      uid: req.user!.uid,
      displayName: req.user!.displayName
    });

    await repo.updateInvestigation(inv.id, {
      agentEvents: [...inv.agentEvents, result.event]
    });

    await dispatchUniqueNotification(repo, {
      userUid: req.user!.uid,
      dedupKey: `ver-req:${inv.id}:${req.user!.uid}`,
      type: 'verification_request',
      title: 'Ownership Verification Ready',
      message: `Answer ${result.claim.questions.length} security questions for case ${inv.caseId}.`,
      relatedInvestigationId: inv.id,
      isDemo: inv.isDemo
    });

    res.status(201).json({ claim: result.claim });
  } catch (err) {
    next(err);
  }
});

investigationsRouter.post('/:id/claims/verify', authenticate, verificationRateLimiter, async (req, res, next) => {
  try {
    const parsed = SubmitClaimAnswersSchema.parse({
      ...req.body,
      investigationId: String(req.params.id)
    });

    const repo = getRepository();
    const inv = await repo.getInvestigation(parsed.investigationId);
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    const foundReport = await repo.getFoundReport(inv.foundReportId);
    if (!foundReport) {
      throw new AppError(404, 'Linked found report not found.', 'NOT_FOUND');
    }

    let claim = await repo.findClaimByInvestigationAndUser(inv.id, req.user!.uid);
    if (!claim) {
      const init = await initiateOwnershipVerification(repo, inv, foundReport, {
        uid: req.user!.uid,
        displayName: req.user!.displayName
      });
      claim = init.claim;
    }

    const outcome = await evaluateOwnershipClaim(repo, claim, foundReport, {
      answers: parsed.answers,
      supportingNotes: parsed.supportingNotes
    });

    const nextInvStatus =
      outcome.claim.status === 'suspicious_flagged' ? 'manual_review' : 'verification_pending';

    await repo.updateInvestigation(inv.id, {
      status: nextInvStatus,
      agentEvents: [...inv.agentEvents, outcome.event]
    });

    if (outcome.claim.status === 'additional_evidence_requested') {
      await dispatchUniqueNotification(repo, {
        userUid: req.user!.uid,
        dedupKey: `add-ev:${inv.id}:${outcome.claim.attemptCount}`,
        type: 'additional_evidence',
        title: 'Additional Evidence Requested',
        message: `Please provide clearer ownership details for case ${inv.caseId} (Attempt ${outcome.claim.attemptCount}/${outcome.claim.maxAttempts}).`,
        relatedInvestigationId: inv.id,
        isDemo: inv.isDemo
      });
    }

    if (outcome.claim.status === 'suspicious_flagged') {
      await dispatchUniqueNotification(repo, {
        userUid: inv.finderUid,
        dedupKey: `suspicious:${inv.id}:${outcome.claim.id}:${outcome.claim.attemptCount}`,
        type: 'suspicious_alert',
        title: 'Suspicious Claim Flagged for Review',
        message: `A claimant's answers for ${inv.caseId} did not match confidential evidence and was flagged.`,
        relatedInvestigationId: inv.id,
        isDemo: inv.isDemo
      });
    }

    res.json({
      claim: outcome.claim,
      evaluation: outcome.evaluation,
      aiMode: outcome.mode
    });
  } catch (err) {
    next(err);
  }
});

const DecisionSchema = z.object({
  claimId: z.string().min(3),
  notes: z.string().max(400).optional().default('')
});

investigationsRouter.post('/:id/approve', authenticate, async (req, res, next) => {
  try {
    const parsed = DecisionSchema.parse(req.body);
    const repo = getRepository();
    const inv = await repo.getInvestigation(String(req.params.id));
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    if (req.user!.role !== 'admin' && req.user!.uid !== inv.finderUid) {
      throw new AppError(403, 'Only the item finder or an administrator can approve ownership.', 'FORBIDDEN');
    }

    const claim = await repo.getClaim(parsed.claimId);
    if (!claim || claim.investigationId !== inv.id) {
      throw new AppError(404, 'Claim not found for this investigation.', 'NOT_FOUND');
    }

    const foundReport = await repo.getFoundReport(inv.foundReportId);
    if (!foundReport) {
      throw new AppError(404, 'Found report not found.', 'NOT_FOUND');
    }

    await repo.updateClaim(claim.id, {
      status: 'approved',
      reviewedByUid: req.user!.uid,
      reviewNotes: sanitizeUntrustedText(parsed.notes, 400)
    });

    // Update investigation ownerUid to the verified claimant
    const updatedInv =
      (await repo.updateInvestigation(inv.id, { ownerUid: claim.claimantUid })) ?? inv;

    const handover = await scheduleSecureHandover(repo, updatedInv, foundReport);

    await repo.updateInvestigation(inv.id, {
      agentEvents: [...updatedInv.agentEvents, handover.event]
    });

    await dispatchUniqueNotification(repo, {
      userUid: claim.claimantUid,
      dedupKey: `approved:${inv.id}:${claim.id}`,
      type: 'claim_approved',
      title: 'Ownership Claim Approved!',
      message: `Your claim for ${inv.caseId} was approved. Handover code: ${handover.plainHandoverCode}`,
      relatedInvestigationId: inv.id,
      isDemo: inv.isDemo
    });

    res.json({
      approved: true,
      recovery: handover.recovery,
      handoverCode: handover.plainHandoverCode
    });
  } catch (err) {
    next(err);
  }
});

investigationsRouter.post('/:id/reject', authenticate, async (req, res, next) => {
  try {
    const parsed = DecisionSchema.parse(req.body);
    const repo = getRepository();
    const inv = await repo.getInvestigation(String(req.params.id));
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    if (req.user!.role !== 'admin' && req.user!.uid !== inv.finderUid) {
      throw new AppError(403, 'Only the item finder or an administrator can reject a claim.', 'FORBIDDEN');
    }

    const claim = await repo.getClaim(parsed.claimId);
    if (!claim || claim.investigationId !== inv.id) {
      throw new AppError(404, 'Claim not found.', 'NOT_FOUND');
    }

    const updated = await repo.updateClaim(claim.id, {
      status: 'rejected',
      reviewedByUid: req.user!.uid,
      reviewNotes: sanitizeUntrustedText(parsed.notes, 400)
    });

    res.json({ claim: updated });
  } catch (err) {
    next(err);
  }
});

investigationsRouter.post('/:id/recover', authenticate, async (req, res, next) => {
  try {
    const parsed = ConfirmHandoverSchema.parse(req.body);
    const repo = getRepository();
    const inv = await repo.getInvestigation(String(req.params.id));
    if (!inv) {
      throw new AppError(404, 'Investigation not found.', 'NOT_FOUND');
    }

    if (req.user!.role !== 'admin' && req.user!.uid !== inv.finderUid) {
      throw new AppError(
        403,
        'Authorized finder or administrator confirmation is required to complete recovery.',
        'FORBIDDEN'
      );
    }

    const result = await confirmItemRecovery(repo, inv, req.user!.uid, parsed.handoverCode);
    await repo.updateInvestigation(inv.id, {
      agentEvents: [...inv.agentEvents, result.event]
    });

    res.json({
      recovered: true,
      recovery: result.recovery
    });
  } catch (err) {
    next(err);
  }
});
