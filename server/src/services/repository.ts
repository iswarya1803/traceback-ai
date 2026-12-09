import type admin from 'firebase-admin';
import type {
  AppNotification,
  ClaimRecord,
  FoundReport,
  Investigation,
  ItemCategory,
  LostReport,
  RecoveryRecord,
  UserProfile
} from '../schemas/domain.js';
import { getFirebaseRuntime } from '../config/firebase.js';

export interface PaginationOptions {
  limit?: number;
  offset?: number;
  category?: ItemCategory;
  search?: string;
  includeDemo?: boolean;
}

export interface IRepository {
  readonly backendName: 'firestore' | 'memory';

  // Users
  upsertUser(profile: UserProfile): Promise<UserProfile>;
  getUser(uid: string): Promise<UserProfile | null>;

  // Lost reports
  createLostReport(report: LostReport): Promise<LostReport>;
  getLostReport(id: string): Promise<LostReport | null>;
  listLostReports(opts?: PaginationOptions & { reporterUid?: string }): Promise<LostReport[]>;
  updateLostReport(id: string, patch: Partial<LostReport>): Promise<LostReport | null>;

  // Found reports
  createFoundReport(report: FoundReport): Promise<FoundReport>;
  getFoundReport(id: string): Promise<FoundReport | null>;
  listFoundReports(opts?: PaginationOptions & { finderUid?: string }): Promise<FoundReport[]>;
  updateFoundReport(id: string, patch: Partial<FoundReport>): Promise<FoundReport | null>;

  // Investigations
  createInvestigation(inv: Investigation): Promise<Investigation>;
  getInvestigation(id: string): Promise<Investigation | null>;
  findInvestigationByPair(lostReportId: string, foundReportId: string): Promise<Investigation | null>;
  listInvestigations(opts?: { userUid?: string; isDemo?: boolean; limit?: number }): Promise<Investigation[]>;
  updateInvestigation(id: string, patch: Partial<Investigation>): Promise<Investigation | null>;

  // Claims
  createClaim(claim: ClaimRecord): Promise<ClaimRecord>;
  getClaim(id: string): Promise<ClaimRecord | null>;
  findClaimByInvestigationAndUser(investigationId: string, claimantUid: string): Promise<ClaimRecord | null>;
  listClaims(opts?: { claimantUid?: string; investigationId?: string; status?: ClaimRecord['status'] }): Promise<ClaimRecord[]>;
  updateClaim(id: string, patch: Partial<ClaimRecord>): Promise<ClaimRecord | null>;

  // Notifications (with deduplication)
  createNotificationIfUnique(notification: AppNotification): Promise<AppNotification | null>;
  listNotifications(userUid: string, limit?: number): Promise<AppNotification[]>;
  markNotificationRead(id: string, userUid: string): Promise<boolean>;

  // Recovery records
  createRecovery(record: RecoveryRecord): Promise<RecoveryRecord>;
  getRecoveryByInvestigation(investigationId: string): Promise<RecoveryRecord | null>;
  listRecoveries(opts?: { userUid?: string }): Promise<RecoveryRecord[]>;
  updateRecovery(id: string, patch: Partial<RecoveryRecord>): Promise<RecoveryRecord | null>;

  // Demo isolation reset
  clearDemoData(): Promise<void>;
}

function matchesSearch(textFields: Array<string | undefined>, query?: string): boolean {
  if (!query || !query.trim()) return true;
  const q = query.trim().toLowerCase();
  return textFields.some((f) => (f ? f.toLowerCase().includes(q) : false));
}

export class MemoryRepository implements IRepository {
  readonly backendName = 'memory' as const;

  private users = new Map<string, UserProfile>();
  private lostReports = new Map<string, LostReport>();
  private foundReports = new Map<string, FoundReport>();
  private investigations = new Map<string, Investigation>();
  private claims = new Map<string, ClaimRecord>();
  private notifications = new Map<string, AppNotification>();
  private recoveries = new Map<string, RecoveryRecord>();

  async upsertUser(profile: UserProfile): Promise<UserProfile> {
    this.users.set(profile.uid, profile);
    return profile;
  }

  async getUser(uid: string): Promise<UserProfile | null> {
    return this.users.get(uid) ?? null;
  }

  async createLostReport(report: LostReport): Promise<LostReport> {
    this.lostReports.set(report.id, report);
    return report;
  }

  async getLostReport(id: string): Promise<LostReport | null> {
    return this.lostReports.get(id) ?? null;
  }

  async listLostReports(opts: PaginationOptions & { reporterUid?: string } = {}): Promise<LostReport[]> {
    const items = Array.from(this.lostReports.values())
      .filter((r) => (opts.reporterUid ? r.reporterUid === opts.reporterUid : true))
      .filter((r) => (opts.category ? r.category === opts.category : true))
      .filter((r) => (opts.includeDemo === false ? !r.isDemo : true))
      .filter((r) => matchesSearch([r.itemName, r.brand, r.color, r.description, r.location.label, r.caseId], opts.search))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const offset = opts.offset ?? 0;
    const limit = opts.limit ?? 50;
    return items.slice(offset, offset + limit);
  }

  async updateLostReport(id: string, patch: Partial<LostReport>): Promise<LostReport | null> {
    const existing = this.lostReports.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.lostReports.set(id, updated);
    return updated;
  }

  async createFoundReport(report: FoundReport): Promise<FoundReport> {
    this.foundReports.set(report.id, report);
    return report;
  }

  async getFoundReport(id: string): Promise<FoundReport | null> {
    return this.foundReports.get(id) ?? null;
  }

  async listFoundReports(opts: PaginationOptions & { finderUid?: string } = {}): Promise<FoundReport[]> {
    const items = Array.from(this.foundReports.values())
      .filter((r) => (opts.finderUid ? r.finderUid === opts.finderUid : true))
      .filter((r) => (opts.category ? r.category === opts.category : true))
      .filter((r) => (opts.includeDemo === false ? !r.isDemo : true))
      .filter((r) => matchesSearch([r.itemName, r.brand, r.color, r.description, r.location.label, r.caseId], opts.search))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const offset = opts.offset ?? 0;
    const limit = opts.limit ?? 50;
    return items.slice(offset, offset + limit);
  }

  async updateFoundReport(id: string, patch: Partial<FoundReport>): Promise<FoundReport | null> {
    const existing = this.foundReports.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.foundReports.set(id, updated);
    return updated;
  }

  async createInvestigation(inv: Investigation): Promise<Investigation> {
    this.investigations.set(inv.id, inv);
    return inv;
  }

  async getInvestigation(id: string): Promise<Investigation | null> {
    return this.investigations.get(id) ?? null;
  }

  async findInvestigationByPair(lostReportId: string, foundReportId: string): Promise<Investigation | null> {
    for (const inv of this.investigations.values()) {
      if (inv.lostReportId === lostReportId && inv.foundReportId === foundReportId) {
        return inv;
      }
    }
    return null;
  }

  async listInvestigations(opts: { userUid?: string; isDemo?: boolean; limit?: number } = {}): Promise<Investigation[]> {
    const items = Array.from(this.investigations.values())
      .filter((inv) =>
        opts.userUid ? inv.ownerUid === opts.userUid || inv.finderUid === opts.userUid : true
      )
      .filter((inv) => (opts.isDemo !== undefined ? inv.isDemo === opts.isDemo : true))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return items.slice(0, opts.limit ?? 50);
  }

  async updateInvestigation(id: string, patch: Partial<Investigation>): Promise<Investigation | null> {
    const existing = this.investigations.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.investigations.set(id, updated);
    return updated;
  }

  async createClaim(claim: ClaimRecord): Promise<ClaimRecord> {
    this.claims.set(claim.id, claim);
    return claim;
  }

  async getClaim(id: string): Promise<ClaimRecord | null> {
    return this.claims.get(id) ?? null;
  }

  async findClaimByInvestigationAndUser(investigationId: string, claimantUid: string): Promise<ClaimRecord | null> {
    for (const c of this.claims.values()) {
      if (c.investigationId === investigationId && c.claimantUid === claimantUid) {
        return c;
      }
    }
    return null;
  }

  async listClaims(opts: { claimantUid?: string; investigationId?: string; status?: ClaimRecord['status'] } = {}): Promise<ClaimRecord[]> {
    return Array.from(this.claims.values())
      .filter((c) => (opts.claimantUid ? c.claimantUid === opts.claimantUid : true))
      .filter((c) => (opts.investigationId ? c.investigationId === opts.investigationId : true))
      .filter((c) => (opts.status ? c.status === opts.status : true))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async updateClaim(id: string, patch: Partial<ClaimRecord>): Promise<ClaimRecord | null> {
    const existing = this.claims.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.claims.set(id, updated);
    return updated;
  }

  async createNotificationIfUnique(notification: AppNotification): Promise<AppNotification | null> {
    for (const existing of this.notifications.values()) {
      if (existing.userUid === notification.userUid && existing.dedupKey === notification.dedupKey) {
        return null;
      }
    }
    this.notifications.set(notification.id, notification);
    return notification;
  }

  async listNotifications(userUid: string, limit = 50): Promise<AppNotification[]> {
    return Array.from(this.notifications.values())
      .filter((n) => n.userUid === userUid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async markNotificationRead(id: string, userUid: string): Promise<boolean> {
    const n = this.notifications.get(id);
    if (!n || n.userUid !== userUid) return false;
    this.notifications.set(id, { ...n, read: true });
    return true;
  }

  async createRecovery(record: RecoveryRecord): Promise<RecoveryRecord> {
    this.recoveries.set(record.id, record);
    return record;
  }

  async getRecoveryByInvestigation(investigationId: string): Promise<RecoveryRecord | null> {
    for (const r of this.recoveries.values()) {
      if (r.investigationId === investigationId) return r;
    }
    return null;
  }

  async listRecoveries(opts: { userUid?: string } = {}): Promise<RecoveryRecord[]> {
    return Array.from(this.recoveries.values())
      .filter((r) => (opts.userUid ? r.ownerUid === opts.userUid || r.finderUid === opts.userUid : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateRecovery(id: string, patch: Partial<RecoveryRecord>): Promise<RecoveryRecord | null> {
    const existing = this.recoveries.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    this.recoveries.set(id, updated);
    return updated;
  }

  async clearDemoData(): Promise<void> {
    for (const [k, v] of this.lostReports) if (v.isDemo) this.lostReports.delete(k);
    for (const [k, v] of this.foundReports) if (v.isDemo) this.foundReports.delete(k);
    for (const [k, v] of this.investigations) if (v.isDemo) this.investigations.delete(k);
    for (const [k, v] of this.claims) if (v.isDemo) this.claims.delete(k);
    for (const [k, v] of this.notifications) if (v.isDemo) this.notifications.delete(k);
    for (const [k, v] of this.recoveries) if (v.isDemo) this.recoveries.delete(k);
  }
}

export class FirestoreRepository implements IRepository {
  readonly backendName = 'firestore' as const;

  constructor(private readonly db: admin.firestore.Firestore) {}

  async upsertUser(profile: UserProfile): Promise<UserProfile> {
    await this.db.collection('users').doc(profile.uid).set(profile, { merge: true });
    return profile;
  }

  async getUser(uid: string): Promise<UserProfile | null> {
    const doc = await this.db.collection('users').doc(uid).get();
    return doc.exists ? (doc.data() as UserProfile) : null;
  }

  async createLostReport(report: LostReport): Promise<LostReport> {
    await this.db.collection('lost_reports').doc(report.id).set(report);
    return report;
  }

  async getLostReport(id: string): Promise<LostReport | null> {
    const doc = await this.db.collection('lost_reports').doc(id).get();
    return doc.exists ? (doc.data() as LostReport) : null;
  }

  async listLostReports(opts: PaginationOptions & { reporterUid?: string } = {}): Promise<LostReport[]> {
    let query: admin.firestore.Query = this.db.collection('lost_reports');
    if (opts.reporterUid) query = query.where('reporterUid', '==', opts.reporterUid);
    if (opts.category) query = query.where('category', '==', opts.category);
    query = query.orderBy('createdAt', 'desc').limit(opts.limit ?? 50);

    const snap = await query.get();
    return snap.docs
      .map((d) => d.data() as LostReport)
      .filter((r) => (opts.includeDemo === false ? !r.isDemo : true))
      .filter((r) => matchesSearch([r.itemName, r.brand, r.color, r.description, r.location.label, r.caseId], opts.search));
  }

  async updateLostReport(id: string, patch: Partial<LostReport>): Promise<LostReport | null> {
    const ref = this.db.collection('lost_reports').doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = { ...(existing.data() as LostReport), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async createFoundReport(report: FoundReport): Promise<FoundReport> {
    await this.db.collection('found_reports').doc(report.id).set(report);
    return report;
  }

  async getFoundReport(id: string): Promise<FoundReport | null> {
    const doc = await this.db.collection('found_reports').doc(id).get();
    return doc.exists ? (doc.data() as FoundReport) : null;
  }

  async listFoundReports(opts: PaginationOptions & { finderUid?: string } = {}): Promise<FoundReport[]> {
    let query: admin.firestore.Query = this.db.collection('found_reports');
    if (opts.finderUid) query = query.where('finderUid', '==', opts.finderUid);
    if (opts.category) query = query.where('category', '==', opts.category);
    query = query.orderBy('createdAt', 'desc').limit(opts.limit ?? 50);

    const snap = await query.get();
    return snap.docs
      .map((d) => d.data() as FoundReport)
      .filter((r) => (opts.includeDemo === false ? !r.isDemo : true))
      .filter((r) => matchesSearch([r.itemName, r.brand, r.color, r.description, r.location.label, r.caseId], opts.search));
  }

  async updateFoundReport(id: string, patch: Partial<FoundReport>): Promise<FoundReport | null> {
    const ref = this.db.collection('found_reports').doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = { ...(existing.data() as FoundReport), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async createInvestigation(inv: Investigation): Promise<Investigation> {
    await this.db.collection('investigations').doc(inv.id).set(inv);
    return inv;
  }

  async getInvestigation(id: string): Promise<Investigation | null> {
    const doc = await this.db.collection('investigations').doc(id).get();
    return doc.exists ? (doc.data() as Investigation) : null;
  }

  async findInvestigationByPair(lostReportId: string, foundReportId: string): Promise<Investigation | null> {
    const snap = await this.db
      .collection('investigations')
      .where('lostReportId', '==', lostReportId)
      .where('foundReportId', '==', foundReportId)
      .limit(1)
      .get();
    return snap.empty ? null : (snap.docs[0]?.data() as Investigation);
  }

  async listInvestigations(opts: { userUid?: string; isDemo?: boolean; limit?: number } = {}): Promise<Investigation[]> {
    let query: admin.firestore.Query = this.db.collection('investigations');
    if (opts.isDemo !== undefined) {
      query = query.where('isDemo', '==', opts.isDemo);
    }
    query = query.orderBy('updatedAt', 'desc').limit(opts.limit ?? 50);
    const snap = await query.get();
    return snap.docs
      .map((d) => d.data() as Investigation)
      .filter((inv) =>
        opts.userUid ? inv.ownerUid === opts.userUid || inv.finderUid === opts.userUid : true
      );
  }

  async updateInvestigation(id: string, patch: Partial<Investigation>): Promise<Investigation | null> {
    const ref = this.db.collection('investigations').doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = { ...(existing.data() as Investigation), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async createClaim(claim: ClaimRecord): Promise<ClaimRecord> {
    await this.db.collection('claims').doc(claim.id).set(claim);
    return claim;
  }

  async getClaim(id: string): Promise<ClaimRecord | null> {
    const doc = await this.db.collection('claims').doc(id).get();
    return doc.exists ? (doc.data() as ClaimRecord) : null;
  }

  async findClaimByInvestigationAndUser(investigationId: string, claimantUid: string): Promise<ClaimRecord | null> {
    const snap = await this.db
      .collection('claims')
      .where('investigationId', '==', investigationId)
      .where('claimantUid', '==', claimantUid)
      .limit(1)
      .get();
    return snap.empty ? null : (snap.docs[0]?.data() as ClaimRecord);
  }

  async listClaims(opts: { claimantUid?: string; investigationId?: string; status?: ClaimRecord['status'] } = {}): Promise<ClaimRecord[]> {
    let query: admin.firestore.Query = this.db.collection('claims');
    if (opts.claimantUid) query = query.where('claimantUid', '==', opts.claimantUid);
    if (opts.investigationId) query = query.where('investigationId', '==', opts.investigationId);
    if (opts.status) query = query.where('status', '==', opts.status);
    const snap = await query.orderBy('updatedAt', 'desc').limit(100).get();
    return snap.docs.map((d) => d.data() as ClaimRecord);
  }

  async updateClaim(id: string, patch: Partial<ClaimRecord>): Promise<ClaimRecord | null> {
    const ref = this.db.collection('claims').doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = { ...(existing.data() as ClaimRecord), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async createNotificationIfUnique(notification: AppNotification): Promise<AppNotification | null> {
    const existing = await this.db
      .collection('notifications')
      .where('userUid', '==', notification.userUid)
      .where('dedupKey', '==', notification.dedupKey)
      .limit(1)
      .get();
    if (!existing.empty) return null;
    await this.db.collection('notifications').doc(notification.id).set(notification);
    return notification;
  }

  async listNotifications(userUid: string, limit = 50): Promise<AppNotification[]> {
    const snap = await this.db
      .collection('notifications')
      .where('userUid', '==', userUid)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    return snap.docs.map((d) => d.data() as AppNotification);
  }

  async markNotificationRead(id: string, userUid: string): Promise<boolean> {
    const ref = this.db.collection('notifications').doc(id);
    const doc = await ref.get();
    if (!doc.exists) return false;
    const data = doc.data() as AppNotification;
    if (data.userUid !== userUid) return false;
    await ref.update({ read: true });
    return true;
  }

  async createRecovery(record: RecoveryRecord): Promise<RecoveryRecord> {
    await this.db.collection('recoveries').doc(record.id).set(record);
    return record;
  }

  async getRecoveryByInvestigation(investigationId: string): Promise<RecoveryRecord | null> {
    const snap = await this.db
      .collection('recoveries')
      .where('investigationId', '==', investigationId)
      .limit(1)
      .get();
    return snap.empty ? null : (snap.docs[0]?.data() as RecoveryRecord);
  }

  async listRecoveries(opts: { userUid?: string } = {}): Promise<RecoveryRecord[]> {
    const snap = await this.db.collection('recoveries').orderBy('createdAt', 'desc').limit(100).get();
    return snap.docs
      .map((d) => d.data() as RecoveryRecord)
      .filter((r) => (opts.userUid ? r.ownerUid === opts.userUid || r.finderUid === opts.userUid : true));
  }

  async updateRecovery(id: string, patch: Partial<RecoveryRecord>): Promise<RecoveryRecord | null> {
    const ref = this.db.collection('recoveries').doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = { ...(existing.data() as RecoveryRecord), ...patch };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async clearDemoData(): Promise<void> {
    const collections = [
      'lost_reports',
      'found_reports',
      'investigations',
      'claims',
      'notifications',
      'recoveries'
    ];
    for (const col of collections) {
      const snap = await this.db.collection(col).where('isDemo', '==', true).get();
      const batch = this.db.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      if (!snap.empty) {
        await batch.commit();
      }
    }
  }
}

let activeRepo: IRepository | null = null;

export function getRepository(): IRepository {
  if (activeRepo) return activeRepo;
  const runtime = getFirebaseRuntime();
  activeRepo = runtime.enabled && runtime.firestore ? new FirestoreRepository(runtime.firestore) : new MemoryRepository();
  return activeRepo;
}

export function setRepositoryForTest(repo: IRepository): void {
  activeRepo = repo;
}
