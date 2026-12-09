import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GeminiAIProvider,
  SimulationAIProvider,
  setAIProviderForTest
} from '@server/services/geminiClient';
import { MemoryRepository } from '@server/services/repository';
import { dispatchUniqueNotification, confirmItemRecovery, scheduleSecureHandover } from '@server/agents/recoveryAgent';
import { evaluateOwnershipClaim, initiateOwnershipVerification } from '@server/agents/verificationAgent';
import type { FoundReport, Investigation } from '@server/schemas/domain';

describe('AI Resilience, Notification Dedup & Verification Guardrails', () => {
  afterEach(() => {
    setAIProviderForTest(null);
    vi.restoreAllMocks();
  });

  it('gracefully falls back to Simulation mode when Gemini API fails', async () => {
    const provider = new GeminiAIProvider('invalid-test-key');
    // Force internal SDK call to fail
    const clientAny = (provider as unknown as {
      client: { models: { generateContent: () => Promise<never> } };
    }).client;
    vi.spyOn(clientAny.models, 'generateContent').mockRejectedValue(new Error('Network timeout'));

    const res = await provider.compareDescriptions({
      lostText: 'Black Wildcraft backpack with silver zipper scuff',
      foundText: 'Dark black Wildcraft rucksack with scuffed zip',
      lostMeta: { itemName: 'Backpack', brand: 'Wildcraft', color: 'Black', category: 'backpack' },
      foundMeta: { itemName: 'Rucksack', brand: 'Wildcraft', color: 'Black', category: 'backpack' }
    });

    expect(res.mode).toBe('simulation');
    expect(res.data.similarityScore).toBeGreaterThan(50);
  });

  it('prevents duplicate notifications with identical dedupKey', async () => {
    const repo = new MemoryRepository();
    const first = await dispatchUniqueNotification(repo, {
      userUid: 'user-1',
      dedupKey: 'match:lost-1:fnd-1:owner',
      type: 'potential_match',
      title: 'Match Found',
      message: 'First notification',
      isDemo: false
    });
    const duplicate = await dispatchUniqueNotification(repo, {
      userUid: 'user-1',
      dedupKey: 'match:lost-1:fnd-1:owner',
      type: 'potential_match',
      title: 'Match Found',
      message: 'Duplicate notification',
      isDemo: false
    });

    expect(first).not.toBeNull();
    expect(duplicate).toBeNull();
    const all = await repo.listNotifications('user-1');
    expect(all).toHaveLength(1);
  });

  it('enforces verification attempt limits and flags suspicious claims', async () => {
    setAIProviderForTest(new SimulationAIProvider());
    const repo = new MemoryRepository();
    const now = new Date().toISOString();

    const found: FoundReport = {
      id: 'fnd-1',
      caseId: 'TB-FND-1',
      finderUid: 'finder-1',
      finderName: 'Finder',
      itemName: 'Black Backpack',
      category: 'backpack',
      brand: 'Wildcraft',
      color: 'Black',
      description: 'Found near library',
      privateDetails: 'Front pocket has physics notebook A.K. and green USB drive',
      custodyStatus: 'campus_security',
      location: { lat: 17.44, lng: 78.35, label: 'Library' },
      foundAt: now,
      aiMode: 'simulation',
      status: 'matched',
      language: 'en',
      isDemo: false,
      createdAt: now,
      updatedAt: now
    };

    const inv: Investigation = {
      id: 'inv-1',
      caseId: 'TB-INV-1',
      lostReportId: 'lost-1',
      foundReportId: 'fnd-1',
      ownerUid: 'claimant-1',
      finderUid: 'finder-1',
      status: 'matched',
      breakdown: {
        overallScore: 88,
        band: 'strong_candidate',
        isHeuristicNotice: 'Heuristic',
        evidenceCoveragePercent: 100,
        components: {
          image: { score: 88, weightApplied: 0.4, configuredWeight: 0.4 },
          description: { score: 88, weightApplied: 0.3, configuredWeight: 0.3 },
          location: { score: 90, weightApplied: 0.2, configuredWeight: 0.2 },
          time: { score: 85, weightApplied: 0.1, configuredWeight: 0.1 }
        }
      },
      explanation: 'Strong match',
      matchingTraits: [],
      conflictingTraits: [],
      distanceMeters: 40,
      timelineCompatible: true,
      timelineDetail: 'Compatible',
      evidenceNodes: [],
      agentEvents: [],
      aiMode: 'simulation',
      isDemo: false,
      createdAt: now,
      updatedAt: now
    };

    await repo.createInvestigation(inv);
    const { claim } = await initiateOwnershipVerification(repo, inv, found, {
      uid: 'claimant-1',
      displayName: 'Claimant'
    });

    for (let i = 1; i <= 3; i++) {
      await evaluateOwnershipClaim(repo, (await repo.getClaim(claim.id))!, found, {
        answers: claim.questions.map((q) => ({ questionId: q.id, answer: 'Not sure maybe red book' })),
        supportingNotes: ''
      });
    }

    const exhausted = (await repo.getClaim(claim.id))!;
    expect(exhausted.attemptCount).toBe(3);
    expect(exhausted.status).toBe('suspicious_flagged');

    await expect(
      evaluateOwnershipClaim(repo, exhausted, found, {
        answers: claim.questions.map((q) => ({ questionId: q.id, answer: 'Attempt 4' })),
        supportingNotes: ''
      })
    ).rejects.toThrow(/Maximum verification attempts exceeded/);
  });

  it('enforces single-use and expiration on handover codes', async () => {
    const repo = new MemoryRepository();
    const now = new Date().toISOString();
    const found: FoundReport = {
      id: 'fnd-2',
      caseId: 'TB-FND-2',
      finderUid: 'finder-1',
      finderName: 'Finder',
      itemName: 'Watch',
      category: 'watch',
      brand: 'Titan',
      color: 'Silver',
      description: 'Silver analog watch',
      privateDetails: 'Engraved initials R.S. on backplate',
      custodyStatus: 'campus_security',
      location: { lat: 17.44, lng: 78.35, label: 'Desk' },
      foundAt: now,
      aiMode: 'simulation',
      status: 'matched',
      language: 'en',
      isDemo: false,
      createdAt: now,
      updatedAt: now
    };
    const inv: Investigation = {
      id: 'inv-2',
      caseId: 'TB-INV-2',
      lostReportId: 'lost-2',
      foundReportId: 'fnd-2',
      ownerUid: 'owner-1',
      finderUid: 'finder-1',
      status: 'verification_pending',
      breakdown: {
        overallScore: 90,
        band: 'strong_candidate',
        isHeuristicNotice: 'Heuristic',
        evidenceCoveragePercent: 100,
        components: {
          image: { score: 90, weightApplied: 0.4, configuredWeight: 0.4 },
          description: { score: 90, weightApplied: 0.3, configuredWeight: 0.3 },
          location: { score: 90, weightApplied: 0.2, configuredWeight: 0.2 },
          time: { score: 90, weightApplied: 0.1, configuredWeight: 0.1 }
        }
      },
      explanation: 'Match',
      matchingTraits: [],
      conflictingTraits: [],
      distanceMeters: 10,
      timelineCompatible: true,
      timelineDetail: 'OK',
      evidenceNodes: [],
      agentEvents: [],
      aiMode: 'simulation',
      isDemo: false,
      createdAt: now,
      updatedAt: now
    };
    await repo.createInvestigation(inv);

    const { plainHandoverCode, recovery } = await scheduleSecureHandover(repo, inv, found);

    // Expired attempt fails
    const futureMs = Date.parse(recovery.expiresAt) + 60_000;
    await expect(
      confirmItemRecovery(repo, inv, 'finder-1', plainHandoverCode, futureMs)
    ).rejects.toThrow(/expired/i);

    // Valid first-time confirmation succeeds
    const done = await confirmItemRecovery(repo, inv, 'finder-1', plainHandoverCode);
    expect(done.recovery.used).toBe(true);

    // Reuse fails
    await expect(
      confirmItemRecovery(repo, inv, 'finder-1', plainHandoverCode)
    ).rejects.toThrow(/already been used/i);
  });
});
