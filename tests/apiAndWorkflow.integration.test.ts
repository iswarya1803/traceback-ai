import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '@server/app';
import { setAIProviderForTest, SimulationAIProvider } from '@server/services/geminiClient';
import { MemoryRepository, setRepositoryForTest } from '@server/services/repository';

describe('TraceBack AI End-to-End API & Security Integration', () => {
  const ownerToken = 'Bearer demo:owner-ananya:owner:Ananya';
  const finderToken = 'Bearer demo:finder-rohan:finder:Rohan';
  const suspectToken = 'Bearer demo:suspect-vikram:owner:Vikram';
  const adminToken = 'Bearer demo:admin-sec:admin:SecurityAdmin';

  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    setRepositoryForTest(new MemoryRepository());
    setAIProviderForTest(new SimulationAIProvider());
    app = createApp();
  });

  it('enforces authentication and role-based access control on protected & admin endpoints', async () => {
    const unauth = await request(app).post('/api/reports/lost').send({});
    expect(unauth.status).toBe(401);

    const ownerAdminAttempt = await request(app)
      .get('/api/dashboard/admin/overview')
      .set('Authorization', ownerToken);
    expect(ownerAdminAttempt.status).toBe(403);

    const adminOk = await request(app)
      .get('/api/dashboard/admin/overview')
      .set('Authorization', adminToken);
    expect(adminOk.status).toBe(200);
  });

  it('executes complete workflow: Lost -> Found -> AI Match -> Notify -> Verify -> Approve -> Recover while protecting privateDetails', async () => {
    // 1. Owner reports lost black Wildcraft backpack
    const lostRes = await request(app)
      .post('/api/reports/lost')
      .set('Authorization', ownerToken)
      .send({
        itemName: 'Black Wildcraft Backpack',
        category: 'backpack',
        brand: 'Wildcraft',
        color: 'Black',
        description: 'Matte black Wildcraft laptop backpack with silver zipper scuff near library steps',
        distinguishingFeatures: ['Blue astronaut pin'],
        location: { lat: 17.4449, lng: 78.3498, label: 'Central Library' },
        lostAt: new Date(Date.now() - 2 * 3600_000).toISOString()
      });
    expect(lostRes.status).toBe(201);
    expect(lostRes.body.report.caseId).toMatch(/^TB-LOST-/);

    // 2. Finder reports matching backpack with confidential privateDetails
    const secretEvidence = 'Front pocket holds physics notebook with initials A.K. and green USB drive';
    const foundRes = await request(app)
      .post('/api/reports/found')
      .set('Authorization', finderToken)
      .send({
        itemName: 'Black Backpack',
        category: 'backpack',
        brand: 'Wildcraft',
        color: 'Black',
        description: 'Black Wildcraft rucksack found near library cafe with scuffed silver zipper',
        privateDetails: secretEvidence,
        custodyStatus: 'campus_security',
        location: { lat: 17.4454, lng: 78.3502, label: 'Library Cafe' },
        foundAt: new Date(Date.now() - 3600_000).toISOString()
      });
    expect(foundRes.status).toBe(201);
    // Private evidence MUST NOT be returned in found creation or list responses
    expect(foundRes.body.report.privateDetails).toBeUndefined();
    expect(foundRes.body.investigationsCount).toBe(1);

    const investigationId = foundRes.body.investigations[0].id as string;
    expect(foundRes.body.investigations[0].breakdown.overallScore).toBeGreaterThanOrEqual(65);

    // 3. Public found list must strip privateDetails
    const listFound = await request(app).get('/api/reports/found');
    expect(listFound.status).toBe(200);
    expect(JSON.stringify(listFound.body)).not.toContain('physics notebook');

    // 4. Owner receives automatic notification
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', ownerToken);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    // 5. Claimant cannot view privateDetails in Investigation Room
    const roomAsOwner = await request(app)
      .get(`/api/investigations/${investigationId}`)
      .set('Authorization', ownerToken);
    expect(roomAsOwner.status).toBe(200);
    expect(roomAsOwner.body.foundReport.privateDetails).toBeUndefined();

    // 6. Suspicious claimant submits wrong answers
    const suspectClaimInit = await request(app)
      .post(`/api/investigations/${investigationId}/claims`)
      .set('Authorization', suspectToken);
    expect(suspectClaimInit.status).toBe(201);
    const suspectVerify = await request(app)
      .post(`/api/investigations/${investigationId}/claims/verify`)
      .set('Authorization', suspectToken)
      .send({
        answers: suspectClaimInit.body.claim.questions.map((q: { id: string }) => ({
          questionId: q.id,
          answer: 'Maybe a red umbrella?'
        }))
      });
    expect(suspectVerify.status).toBe(200);
    expect(suspectVerify.body.evaluation.alignmentScore).toBeLessThan(40);

    // 7. Genuine owner initiates verification & provides accurate evidence
    const ownerClaimInit = await request(app)
      .post(`/api/investigations/${investigationId}/claims`)
      .set('Authorization', ownerToken);
    expect(ownerClaimInit.status).toBe(201);

    const ownerVerify = await request(app)
      .post(`/api/investigations/${investigationId}/claims/verify`)
      .set('Authorization', ownerToken)
      .send({
        answers: ownerClaimInit.body.claim.questions.map((q: { id: string }) => ({
          questionId: q.id,
          answer: 'Physics notebook with initials A.K. and a green USB drive inside front pocket.'
        })),
        supportingNotes: 'Student ID matches A.K.'
      });
    expect(ownerVerify.status).toBe(200);
    expect(ownerVerify.body.evaluation.alignmentScore).toBeGreaterThanOrEqual(65);

    // 8. Non-finder owner CANNOT approve their own claim
    const selfApprove = await request(app)
      .post(`/api/investigations/${investigationId}/approve`)
      .set('Authorization', ownerToken)
      .send({ claimId: ownerClaimInit.body.claim.id });
    expect(selfApprove.status).toBe(403);

    // 9. Finder approves genuine claim -> receives single-use handover code
    const finderApprove = await request(app)
      .post(`/api/investigations/${investigationId}/approve`)
      .set('Authorization', finderToken)
      .send({ claimId: ownerClaimInit.body.claim.id, notes: 'Verified details' });
    expect(finderApprove.status).toBe(200);
    expect(finderApprove.body.approved).toBe(true);
    const code = finderApprove.body.handoverCode as string;
    expect(code).toMatch(/^TB-/);

    // 10. Finder confirms recovery with handover code
    const recoverRes = await request(app)
      .post(`/api/investigations/${investigationId}/recover`)
      .set('Authorization', finderToken)
      .send({ handoverCode: code });
    expect(recoverRes.status).toBe(200);
    expect(recoverRes.body.recovered).toBe(true);
    expect(recoverRes.body.recovery.used).toBe(true);

    // 11. Reusing code fails
    const reuseRes = await request(app)
      .post(`/api/investigations/${investigationId}/recover`)
      .set('Authorization', finderToken)
      .send({ handoverCode: code });
    expect(reuseRes.status).toBe(400);
  });

  it('runs and resets the isolated Hackathon Demo endpoint cleanly', async () => {
    const demoRun = await request(app).post('/api/demo/run');
    expect(demoRun.status).toBe(200);
    expect(demoRun.body.demoMode).toBe(true);
    expect(demoRun.body.investigation.status).toBe('recovered');

    const demoReset = await request(app).post('/api/demo/reset');
    expect(demoReset.status).toBe(200);
    expect(demoReset.body.reset).toBe(true);
  });
});
