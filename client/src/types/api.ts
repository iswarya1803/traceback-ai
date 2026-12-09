export type UserRole = 'owner' | 'finder' | 'admin';

export type ItemCategory =
  | 'backpack'
  | 'wallet'
  | 'phone'
  | 'keys'
  | 'watch'
  | 'electronics'
  | 'documents'
  | 'accessories'
  | 'other';

export type CustodyStatus =
  | 'with_finder'
  | 'campus_security'
  | 'lost_and_found_desk'
  | 'police_station';

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export interface VisionAnalysisResult {
  category: ItemCategory;
  itemName: string;
  brand: string;
  primaryColor: string;
  secondaryColors: string[];
  shape: string;
  distinguishingFeatures: string[];
  uncertainAttributes: string[];
  confidence: number;
  summary: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface LostReport {
  id: string;
  caseId: string;
  reporterUid: string;
  reporterName: string;
  itemName: string;
  category: ItemCategory;
  brand: string;
  color: string;
  description: string;
  distinguishingFeatures: string[];
  location: GeoPoint;
  lostAt: string;
  imageDataUrl?: string;
  visionAnalysis?: VisionAnalysisResult;
  aiMode: 'gemini' | 'simulation';
  status: 'searching' | 'matched' | 'verifying' | 'recovered' | 'closed';
  language: 'en' | 'te' | 'hi';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FoundReport {
  id: string;
  caseId: string;
  finderUid: string;
  finderName: string;
  itemName: string;
  category: ItemCategory;
  brand: string;
  color: string;
  description: string;
  privateDetails?: string;
  custodyStatus: CustodyStatus;
  location: GeoPoint;
  foundAt: string;
  imageDataUrl?: string;
  visionAnalysis?: VisionAnalysisResult;
  aiMode: 'gemini' | 'simulation';
  status: 'unclaimed' | 'matched' | 'verifying' | 'recovered' | 'closed';
  language: 'en' | 'te' | 'hi';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentEvent {
  id: string;
  agent:
    | 'Supervisor'
    | 'VisionDetective'
    | 'SemanticDetective'
    | 'LocationTimeline'
    | 'MatchingDetective'
    | 'OwnershipVerifier'
    | 'RecoveryCoordinator';
  status: 'queued' | 'running' | 'completed' | 'warning' | 'failed';
  summary: string;
  timestamp: string;
  durationMs: number;
  mode: 'gemini' | 'simulation' | 'deterministic';
}

export interface EvidenceNode {
  id: string;
  type: 'visual' | 'semantic' | 'location' | 'timeline' | 'conflict';
  label: string;
  detail: string;
  scoreImpact: number;
  isMatch: boolean;
}

export interface MatchScoreBreakdown {
  overallScore: number;
  band: 'strong_candidate' | 'possible_candidate' | 'low_similarity';
  isHeuristicNotice: string;
  evidenceCoveragePercent: number;
  components: {
    image: { score: number | null; weightApplied: number; configuredWeight: number };
    description: { score: number | null; weightApplied: number; configuredWeight: number };
    location: { score: number | null; weightApplied: number; configuredWeight: number };
    time: { score: number | null; weightApplied: number; configuredWeight: number };
  };
}

export interface Investigation {
  id: string;
  caseId: string;
  lostReportId: string;
  foundReportId: string;
  ownerUid: string;
  finderUid: string;
  status:
    | 'analyzing'
    | 'matched'
    | 'verification_pending'
    | 'manual_review'
    | 'approved_for_handover'
    | 'recovered'
    | 'rejected'
    | 'escalated';
  breakdown: MatchScoreBreakdown;
  explanation: string;
  matchingTraits: string[];
  conflictingTraits: string[];
  distanceMeters: number;
  timelineCompatible: boolean;
  timelineDetail: string;
  evidenceNodes: EvidenceNode[];
  agentEvents: AgentEvent[];
  aiMode: 'gemini' | 'simulation';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimRecord {
  id: string;
  investigationId: string;
  caseId: string;
  claimantUid: string;
  claimantName: string;
  questions: Array<{ id: string; prompt: string; evidenceHintKey: string }>;
  attemptCount: number;
  maxAttempts: number;
  status:
    | 'awaiting_answers'
    | 'under_review'
    | 'additional_evidence_requested'
    | 'suspicious_flagged'
    | 'approved'
    | 'rejected';
  lastEvaluation?: {
    alignmentScore: number;
    consistentDetails: string[];
    inconsistentDetails: string[];
    suspiciousIndicators: string[];
    recommendation: string;
    summary: string;
  };
  reviewNotes?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userUid: string;
  dedupKey: string;
  type: string;
  title: string;
  message: string;
  relatedInvestigationId?: string;
  read: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface RecoveryRecord {
  id: string;
  investigationId: string;
  caseId: string;
  ownerUid: string;
  finderUid: string;
  recommendedLocation: string;
  handoverCodePreview?: string;
  expiresAt: string;
  used: boolean;
  recoveredAt?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
  geminiMode: 'gemini' | 'simulation';
  geminiModel: string;
  storageBackend: 'firestore' | 'memory';
  firebaseAuthEnabled: boolean;
  demoAuthEnabled: boolean;
  uptimeSeconds: number;
}
