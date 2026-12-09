import { z } from 'zod';

export const USER_ROLES = ['owner', 'finder', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ITEM_CATEGORIES = [
  'backpack',
  'wallet',
  'phone',
  'keys',
  'watch',
  'electronics',
  'documents',
  'accessories',
  'other'
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const CUSTODY_STATUSES = [
  'with_finder',
  'campus_security',
  'lost_and_found_desk',
  'police_station'
] as const;
export type CustodyStatus = (typeof CUSTODY_STATUSES)[number];

export const GeoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: z.string().trim().min(2).max(160)
});
export type GeoPoint = z.infer<typeof GeoPointSchema>;

export const VisionAnalysisSchema = z.object({
  category: z.enum(ITEM_CATEGORIES).catch('other'),
  itemName: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(80).default('Unknown'),
  primaryColor: z.string().trim().min(1).max(60),
  secondaryColors: z.array(z.string().trim().max(60)).max(5).default([]),
  shape: z.string().trim().max(100).default('Standard'),
  distinguishingFeatures: z.array(z.string().trim().max(160)).max(10).default([]),
  uncertainAttributes: z.array(z.string().trim().max(160)).max(8).default([]),
  confidence: z.number().min(0).max(1),
  summary: z.string().trim().max(500)
});
export type VisionAnalysisResult = z.infer<typeof VisionAnalysisSchema>;

export const VisionComparisonSchema = z.object({
  similarityScore: z.number().min(0).max(100),
  matchingVisualTraits: z.array(z.string().trim().max(180)).max(10),
  conflictingVisualTraits: z.array(z.string().trim().max(180)).max(10),
  uncertainObservations: z.array(z.string().trim().max(180)).max(8).default([]),
  rationale: z.string().trim().max(400)
});
export type VisionComparisonResult = z.infer<typeof VisionComparisonSchema>;

export const SemanticComparisonSchema = z.object({
  similarityScore: z.number().min(0).max(100),
  matchingCharacteristics: z.array(z.string().trim().max(180)).max(10),
  recognizedSynonyms: z.array(z.string().trim().max(120)).max(8).default([]),
  contradictoryEvidence: z.array(z.string().trim().max(180)).max(10),
  rationale: z.string().trim().max(400)
});
export type SemanticComparisonResult = z.infer<typeof SemanticComparisonSchema>;

export const VerificationQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        prompt: z.string().trim().min(10).max(240),
        evidenceHintKey: z.string().trim().max(80)
      })
    )
    .min(1)
    .max(4)
});
export type VerificationQuestionsResult = z.infer<typeof VerificationQuestionsSchema>;

export const VerificationEvaluationSchema = z.object({
  alignmentScore: z.number().min(0).max(100),
  consistentDetails: z.array(z.string().trim().max(180)).max(8),
  inconsistentDetails: z.array(z.string().trim().max(180)).max(8),
  suspiciousIndicators: z.array(z.string().trim().max(180)).max(8),
  recommendation: z.enum(['finder_review', 'request_more_evidence', 'escalate_admin', 'reject_suspicious']),
  summary: z.string().trim().max(400)
});
export type VerificationEvaluationResult = z.infer<typeof VerificationEvaluationSchema>;

export const CreateLostReportSchema = z.object({
  itemName: z.string().trim().min(2).max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().trim().max(80).optional().default('Unknown'),
  color: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(1500),
  distinguishingFeatures: z.array(z.string().trim().max(160)).max(10).optional().default([]),
  location: GeoPointSchema,
  lostAt: z.string().datetime({ offset: true }).or(z.string().min(10).max(40)),
  imageDataUrl: z.string().max(4_000_000).optional(),
  language: z.enum(['en', 'te', 'hi']).optional().default('en'),
  isDemo: z.boolean().optional().default(false)
});

export const CreateFoundReportSchema = z.object({
  itemName: z.string().trim().min(2).max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().trim().max(80).optional().default('Unknown'),
  color: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(1500),
  privateDetails: z.string().trim().min(8).max(1500),
  custodyStatus: z.enum(CUSTODY_STATUSES),
  location: GeoPointSchema,
  foundAt: z.string().datetime({ offset: true }).or(z.string().min(10).max(40)),
  imageDataUrl: z.string().max(4_000_000).optional(),
  language: z.enum(['en', 'te', 'hi']).optional().default('en'),
  isDemo: z.boolean().optional().default(false)
});

export const SubmitClaimAnswersSchema = z.object({
  investigationId: z.string().trim().min(3).max(80),
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1).max(40),
        answer: z.string().trim().min(1).max(600)
      })
    )
    .min(1)
    .max(5),
  supportingNotes: z.string().trim().max(800).optional().default('')
});

export const ConfirmHandoverSchema = z.object({
  handoverCode: z.string().trim().min(6).max(32)
});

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
  /** Strictly confidential: never returned to claimants or public listing routes */
  privateDetails: string;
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

export type PublicFoundReport = Omit<FoundReport, 'privateDetails'>;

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

export interface VerificationQuestion {
  id: string;
  prompt: string;
  evidenceHintKey: string;
}

export interface ClaimRecord {
  id: string;
  investigationId: string;
  caseId: string;
  claimantUid: string;
  claimantName: string;
  questions: VerificationQuestion[];
  attemptCount: number;
  maxAttempts: number;
  status:
    | 'awaiting_answers'
    | 'under_review'
    | 'additional_evidence_requested'
    | 'suspicious_flagged'
    | 'approved'
    | 'rejected';
  lastEvaluation?: VerificationEvaluationResult;
  attempts: Array<{
    attemptNumber: number;
    submittedAt: string;
    answers: Array<{ questionId: string; answer: string }>;
    supportingNotes: string;
    evaluation: VerificationEvaluationResult;
  }>;
  reviewedByUid?: string;
  reviewNotes?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userUid: string;
  dedupKey: string;
  type:
    | 'potential_match'
    | 'verification_request'
    | 'additional_evidence'
    | 'claim_approved'
    | 'handover_scheduled'
    | 'item_recovered'
    | 'suspicious_alert';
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
  handoverCodeHash: string;
  /** Only generated once and returned to authorized participants on creation; cleared on confirmation */
  handoverCodePreview?: string;
  expiresAt: string;
  used: boolean;
  recoveredAt?: string;
  confirmedByUid?: string;
  isDemo: boolean;
  createdAt: string;
}
