import crypto from 'node:crypto';
import { Router } from 'express';
import { confirmItemRecovery, scheduleSecureHandover } from '../agents/recoveryAgent.js';
import { investigatePair } from '../agents/supervisorAgent.js';
import {
  evaluateOwnershipClaim,
  initiateOwnershipVerification
} from '../agents/verificationAgent.js';
import type { FoundReport, LostReport } from '../schemas/domain.js';
import { getRepository } from '../services/repository.js';
import { generateCaseId } from '../utils/security.js';

export const demoRouter = Router();

/**
 * Isolated Hackathon Demo Scenario (Requirement 28):
 * 1. Student loses black Wildcraft backpack near Central Library.
 * 2. Another student finds a matching black backpack near Library Cafe.
 * 3. Autonomous agents analyze & match both reports -> owner notified.
 * 4. Suspicious claimant submits wrong answers -> flagged.
 * 5. Genuine owner submits accurate private evidence -> finder approves.
 * 6. Cryptographic handover code generated -> item recovered.
 */
demoRouter.post('/run', async (_req, res, next) => {
  try {
    const repo = getRepository();
    await repo.clearDemoData();

    const ownerUid = 'demo-student-ananya';
    const finderUid = 'demo-finder-rohan';
    const suspectUid = 'demo-suspect-vikram';

    await Promise.all([
      repo.upsertUser({
        uid: ownerUid,
        email: 'ananya.demo@traceback.ai',
        displayName: 'Ananya (Owner)',
        role: 'owner',
        createdAt: new Date().toISOString()
      }),
      repo.upsertUser({
        uid: finderUid,
        email: 'rohan.demo@traceback.ai',
        displayName: 'Rohan (Finder)',
        role: 'finder',
        createdAt: new Date().toISOString()
      }),
      repo.upsertUser({
        uid: suspectUid,
        email: 'vikram.demo@traceback.ai',
        displayName: 'Vikram (Suspicious Claimant)',
        role: 'owner',
        createdAt: new Date().toISOString()
      })
    ]);

    const lostTime = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const foundTime = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const now = new Date().toISOString();

    const lostReport: LostReport = {
      id: `lost-demo-${crypto.randomUUID()}`,
      caseId: generateCaseId('LOST'),
      reporterUid: ownerUid,
      reporterName: 'Ananya (Owner)',
      itemName: 'Black Wildcraft Laptop Backpack',
      category: 'backpack',
      brand: 'Wildcraft',
      color: 'Black',
      description:
        'Matte black Wildcraft laptop backpack with padded shoulder straps, silver front zipper, and subtle scuff mark on the bottom corner. Lost near the College Central Library reading steps.',
      distinguishingFeatures: [
        'Small blue astronaut enamel pin on left strap',
        'Silver scratch on main zipper pull'
      ],
      location: {
        lat: 17.4449,
        lng: 78.3498,
        label: 'College Central Library — Reading Steps'
      },
      lostAt: lostTime,
      aiMode: 'simulation',
      status: 'searching',
      language: 'en',
      isDemo: true,
      createdAt: now,
      updatedAt: now
    };

    const foundReport: FoundReport = {
      id: `fnd-demo-${crypto.randomUUID()}`,
      caseId: generateCaseId('FND'),
      finderUid,
      finderName: 'Rohan (Finder)',
      itemName: 'Black Backpack (Wildcraft)',
      category: 'backpack',
      brand: 'Wildcraft',
      color: 'Black',
      description:
        'Found a dark black Wildcraft rucksack near the Library Cafe bench. Has padded straps and minor scuffing near base.',
      privateDetails:
        'Front pocket contains a spiral physics notebook with initials A.K. and a green USB drive; small blue astronaut pin clipped inside flap.',
      custodyStatus: 'campus_security',
      location: {
        lat: 17.4454,
        lng: 78.3502,
        label: 'Library Cafe Bench (65m from Central Library)'
      },
      foundAt: foundTime,
      aiMode: 'simulation',
      status: 'unclaimed',
      language: 'en',
      isDemo: true,
      createdAt: now,
      updatedAt: now
    };

    await repo.createLostReport(lostReport);
    await repo.createFoundReport(foundReport);

    // Step 3: Autonomous AI investigation
    const investigation = await investigatePair(repo, lostReport, foundReport);

    // Step 4: Suspicious claimant fails verification
    const suspectInit = await initiateOwnershipVerification(repo, investigation, foundReport, {
      uid: suspectUid,
      displayName: 'Vikram (Suspicious Claimant)'
    });
    const suspectEval = await evaluateOwnershipClaim(repo, suspectInit.claim, foundReport, {
      answers: suspectInit.claim.questions.map((q) => ({
        questionId: q.id,
        answer: 'Maybe a red wallet and some snacks? Not sure.'
      })),
      supportingNotes: 'I think it might be mine from yesterday.'
    });

    // Step 5: Genuine owner verifies confidential evidence
    const ownerInit = await initiateOwnershipVerification(repo, investigation, foundReport, {
      uid: ownerUid,
      displayName: 'Ananya (Owner)'
    });
    const ownerEval = await evaluateOwnershipClaim(repo, ownerInit.claim, foundReport, {
      answers: ownerInit.claim.questions.map((q) => ({
        questionId: q.id,
        answer: 'Inside the front pocket is my spiral physics notebook with initials A.K., a green USB drive, and a blue astronaut pin.'
      })),
      supportingNotes: 'I can show my student ID matching A.K. at the campus security desk.'
    });

    // Step 6: Finder approves genuine claim -> generate single-use handover code -> confirm recovery
    await repo.updateClaim(ownerEval.claim.id, {
      status: 'approved',
      reviewedByUid: finderUid,
      reviewNotes: 'Confirmed physics notebook initials and astronaut pin.'
    });

    const handover = await scheduleSecureHandover(repo, investigation, foundReport);
    const recoveryOutcome = await confirmItemRecovery(
      repo,
      investigation,
      finderUid,
      handover.plainHandoverCode
    );

    const finalInvestigation = await repo.getInvestigation(investigation.id);
    const ownerNotifications = await repo.listNotifications(ownerUid, 20);

    res.json({
      demoMode: true,
      message: 'Synthetic Hackathon Demo workflow completed end-to-end.',
      investigation: finalInvestigation,
      lostReport,
      foundReportPublic: { ...foundReport, privateDetails: '[CONFIDENTIAL — PROTECTED]' },
      suspiciousClaim: suspectEval.claim,
      genuineClaim: await repo.getClaim(ownerEval.claim.id),
      handoverCodeIssued: handover.plainHandoverCode,
      recovery: recoveryOutcome.recovery,
      ownerNotifications
    });
  } catch (err) {
    next(err);
  }
});

demoRouter.post('/reset', async (_req, res, next) => {
  try {
    const repo = getRepository();
    await repo.clearDemoData();
    res.json({ reset: true, message: 'Demo data cleared cleanly.' });
  } catch (err) {
    next(err);
  }
});
