import { Router } from 'express';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { getRepository } from '../services/repository.js';
import { sanitizePublicFoundReport } from './reports.js';

export const dashboardRouter = Router();

dashboardRouter.get('/stats', optionalAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const includeDemo = req.query.includeDemo === 'true';

    const [lostReports, foundReports, investigations, claims, recoveries] = await Promise.all([
      repo.listLostReports({ limit: 200, includeDemo }),
      repo.listFoundReports({ limit: 200, includeDemo }),
      repo.listInvestigations({ limit: 200 }),
      repo.listClaims({}),
      repo.listRecoveries({})
    ]);

    const filteredInv = includeDemo ? investigations : investigations.filter((i) => !i.isDemo);
    const filteredClaims = includeDemo ? claims : claims.filter((c) => !c.isDemo);
    const filteredRecoveries = includeDemo ? recoveries : recoveries.filter((r) => !r.isDemo);

    const activeInvestigations = filteredInv.filter(
      (i) => i.status !== 'recovered' && i.status !== 'rejected'
    ).length;

    const pendingVerifications = filteredClaims.filter(
      (c) =>
        c.status === 'awaiting_answers' ||
        c.status === 'under_review' ||
        c.status === 'additional_evidence_requested'
    ).length;

    const suspiciousClaims = filteredClaims.filter((c) => c.status === 'suspicious_flagged').length;

    const avgMatchScore =
      filteredInv.length > 0
        ? Math.round(
            filteredInv.reduce((sum, i) => sum + i.breakdown.overallScore, 0) / filteredInv.length
          )
        : 0;

    const mapPoints = [
      ...lostReports.map((l) => ({
        id: l.id,
        caseId: l.caseId,
        type: 'lost' as const,
        itemName: l.itemName,
        category: l.category,
        lat: l.location.lat,
        lng: l.location.lng,
        label: l.location.label,
        status: l.status
      })),
      ...foundReports.map((f) => ({
        id: f.id,
        caseId: f.caseId,
        type: 'found' as const,
        itemName: f.itemName,
        category: f.category,
        lat: f.location.lat,
        lng: f.location.lng,
        label: f.location.label,
        status: f.status
      }))
    ];

    res.json({
      stats: {
        totalLostReports: lostReports.length,
        totalFoundReports: foundReports.length,
        activeInvestigations,
        potentialMatches: filteredInv.filter((i) => i.breakdown.overallScore >= 65).length,
        pendingVerifications,
        suspiciousClaims,
        recoveredItems: filteredRecoveries.filter((r) => r.used).length,
        averageMatchScore: avgMatchScore
      },
      mapPoints
    });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get('/admin/overview', authenticate, requireRole('admin'), async (_req, res, next) => {
  try {
    const repo = getRepository();
    const [lostReports, foundReports, investigations, claims, recoveries] = await Promise.all([
      repo.listLostReports({ limit: 100, includeDemo: true }),
      repo.listFoundReports({ limit: 100, includeDemo: true }),
      repo.listInvestigations({ limit: 100 }),
      repo.listClaims({}),
      repo.listRecoveries({})
    ]);

    const agentLogs = investigations
      .flatMap((inv) =>
        inv.agentEvents.map((evt) => ({
          ...evt,
          caseId: inv.caseId,
          investigationId: inv.id
        }))
      )
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 60);

    res.json({
      lostReports,
      foundReports: foundReports.map(sanitizePublicFoundReport),
      investigations,
      suspiciousClaims: claims.filter((c) => c.status === 'suspicious_flagged'),
      pendingClaims: claims.filter(
        (c) => c.status === 'under_review' || c.status === 'additional_evidence_requested'
      ),
      allClaims: claims,
      recoveries,
      agentLogs
    });
  } catch (err) {
    next(err);
  }
});
