import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  triggerInvestigationForFoundReport,
  triggerInvestigationForLostReport
} from '../agents/supervisorAgent.js';
import { runVisionExtraction } from '../agents/visionAgent.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  CreateFoundReportSchema,
  CreateLostReportSchema,
  ITEM_CATEGORIES,
  type FoundReport,
  type ItemCategory,
  type LostReport,
  type PublicFoundReport
} from '../schemas/domain.js';
import { getRepository } from '../services/repository.js';
import {
  generateCaseId,
  parseAndValidateImageDataUrl,
  sanitizeUntrustedText
} from '../utils/security.js';

export const reportsRouter = Router();

export function sanitizePublicFoundReport(report: FoundReport): PublicFoundReport {
  const { privateDetails: _hidden, ...publicPart } = report;
  return publicPart;
}

const AnalyzeImageSchema = z.object({
  imageDataUrl: z.string().min(30).max(4_000_000),
  hintCategory: z.enum(ITEM_CATEGORIES).optional(),
  hintDescription: z.string().max(400).optional()
});

reportsRouter.post('/analyze-image', authenticate, async (req, res, next) => {
  try {
    const parsed = AnalyzeImageSchema.parse(req.body);
    const result = await runVisionExtraction({
      imageDataUrl: parsed.imageDataUrl,
      hintCategory: parsed.hintCategory,
      hintDescription: parsed.hintDescription ? sanitizeUntrustedText(parsed.hintDescription, 400) : undefined
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

reportsRouter.post('/lost', authenticate, async (req, res, next) => {
  try {
    const parsed = CreateLostReportSchema.parse(req.body);

    let visionAnalysis;
    let aiMode: 'gemini' | 'simulation' = 'simulation';

    if (parsed.imageDataUrl) {
      parseAndValidateImageDataUrl(parsed.imageDataUrl);
      const extraction = await runVisionExtraction({
        imageDataUrl: parsed.imageDataUrl,
        hintCategory: parsed.category,
        hintDescription: sanitizeUntrustedText(parsed.description, 400)
      });
      visionAnalysis = extraction.analysis;
      aiMode = extraction.mode;
    }

    const now = new Date().toISOString();
    const report: LostReport = {
      id: `lost-${crypto.randomUUID()}`,
      caseId: generateCaseId('LOST'),
      reporterUid: req.user!.uid,
      reporterName: req.user!.displayName,
      itemName: sanitizeUntrustedText(parsed.itemName, 120),
      category: parsed.category,
      brand: sanitizeUntrustedText(parsed.brand || 'Unknown', 80),
      color: sanitizeUntrustedText(parsed.color, 60),
      description: sanitizeUntrustedText(parsed.description, 1500),
      distinguishingFeatures: parsed.distinguishingFeatures.map((f) => sanitizeUntrustedText(f, 160)),
      location: {
        lat: parsed.location.lat,
        lng: parsed.location.lng,
        label: sanitizeUntrustedText(parsed.location.label, 160)
      },
      lostAt: new Date(parsed.lostAt).toISOString(),
      imageDataUrl: parsed.imageDataUrl,
      visionAnalysis,
      aiMode,
      status: 'searching',
      language: parsed.language,
      isDemo: parsed.isDemo,
      createdAt: now,
      updatedAt: now
    };

    const repo = getRepository();
    await repo.createLostReport(report);
    const investigations = await triggerInvestigationForLostReport(repo, report);

    res.status(201).json({
      report,
      investigationsCount: investigations.length,
      investigations
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/lost', optionalAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const category =
      typeof req.query.category === 'string' && ITEM_CATEGORIES.includes(req.query.category as ItemCategory)
        ? (req.query.category as ItemCategory)
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;
    const mine = req.query.mine === 'true';

    const reports = await repo.listLostReports({
      limit,
      offset,
      category,
      search,
      reporterUid: mine && req.user ? req.user.uid : undefined,
      includeDemo: req.query.includeDemo === 'true'
    });

    res.json({ reports, count: reports.length });
  } catch (err) {
    next(err);
  }
});

reportsRouter.post('/found', authenticate, async (req, res, next) => {
  try {
    const parsed = CreateFoundReportSchema.parse(req.body);

    let visionAnalysis;
    let aiMode: 'gemini' | 'simulation' = 'simulation';

    if (parsed.imageDataUrl) {
      parseAndValidateImageDataUrl(parsed.imageDataUrl);
      const extraction = await runVisionExtraction({
        imageDataUrl: parsed.imageDataUrl,
        hintCategory: parsed.category,
        hintDescription: sanitizeUntrustedText(parsed.description, 400)
      });
      visionAnalysis = extraction.analysis;
      aiMode = extraction.mode;
    }

    const now = new Date().toISOString();
    const report: FoundReport = {
      id: `fnd-${crypto.randomUUID()}`,
      caseId: generateCaseId('FND'),
      finderUid: req.user!.uid,
      finderName: req.user!.displayName,
      itemName: sanitizeUntrustedText(parsed.itemName, 120),
      category: parsed.category,
      brand: sanitizeUntrustedText(parsed.brand || 'Unknown', 80),
      color: sanitizeUntrustedText(parsed.color, 60),
      description: sanitizeUntrustedText(parsed.description, 1500),
      privateDetails: sanitizeUntrustedText(parsed.privateDetails, 1500),
      custodyStatus: parsed.custodyStatus,
      location: {
        lat: parsed.location.lat,
        lng: parsed.location.lng,
        label: sanitizeUntrustedText(parsed.location.label, 160)
      },
      foundAt: new Date(parsed.foundAt).toISOString(),
      imageDataUrl: parsed.imageDataUrl,
      visionAnalysis,
      aiMode,
      status: 'unclaimed',
      language: parsed.language,
      isDemo: parsed.isDemo,
      createdAt: now,
      updatedAt: now
    };

    const repo = getRepository();
    await repo.createFoundReport(report);
    const investigations = await triggerInvestigationForFoundReport(repo, report);

    res.status(201).json({
      report: sanitizePublicFoundReport(report),
      investigationsCount: investigations.length,
      investigations
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/found', optionalAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const category =
      typeof req.query.category === 'string' && ITEM_CATEGORIES.includes(req.query.category as ItemCategory)
        ? (req.query.category as ItemCategory)
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;
    const mine = req.query.mine === 'true';

    const reports = await repo.listFoundReports({
      limit,
      offset,
      category,
      search,
      finderUid: mine && req.user ? req.user.uid : undefined,
      includeDemo: req.query.includeDemo === 'true'
    });

    // Always strip confidential privateDetails on list routes
    res.json({
      reports: reports.map(sanitizePublicFoundReport),
      count: reports.length
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/found/:id', authenticate, async (req, res, next) => {
  try {
    const repo = getRepository();
    const id = String(req.params.id);
    const report = await repo.getFoundReport(id);
    if (!report) {
      throw new AppError(404, 'Found report not found.', 'NOT_FOUND');
    }

    const canViewPrivate = req.user!.role === 'admin' || req.user!.uid === report.finderUid;
    res.json({
      report: canViewPrivate ? report : sanitizePublicFoundReport(report)
    });
  } catch (err) {
    next(err);
  }
});
