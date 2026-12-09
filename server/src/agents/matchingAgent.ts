import { config, type MatchingWeights } from '../config/env.js';
import type {
  AgentEvent,
  EvidenceNode,
  MatchScoreBreakdown,
  SemanticComparisonResult,
  VisionComparisonResult
} from '../schemas/domain.js';
import type { LocationComparisonResult, TimelineComparisonResult } from '../utils/geoTime.js';

export interface MatchingInput {
  imageScore: number | null;
  descriptionScore: number | null;
  locationScore: number | null;
  timeScore: number | null;
  visionComparison: VisionComparisonResult | null;
  semanticComparison: SemanticComparisonResult;
  locationResult: LocationComparisonResult;
  timelineResult: TimelineComparisonResult;
  weights?: MatchingWeights;
}

export interface MatchingOutput {
  breakdown: MatchScoreBreakdown;
  explanation: string;
  matchingTraits: string[];
  conflictingTraits: string[];
  evidenceNodes: EvidenceNode[];
  event: AgentEvent;
}

/**
 * Computes weighted match score with transparent redistribution when any
 * evidence modality is missing, and classifies heuristic match bands.
 */
export function calculateWeightedMatchBreakdown(
  scores: {
    image: number | null;
    description: number | null;
    location: number | null;
    time: number | null;
  },
  weights: MatchingWeights = config.weights,
  impossibleTimeline = false
): MatchScoreBreakdown {
  const entries: Array<{
    key: keyof MatchingWeights;
    score: number | null;
    configuredWeight: number;
  }> = [
    { key: 'image', score: scores.image, configuredWeight: weights.image },
    { key: 'description', score: scores.description, configuredWeight: weights.description },
    { key: 'location', score: scores.location, configuredWeight: weights.location },
    { key: 'time', score: scores.time, configuredWeight: weights.time }
  ];

  const availableWeightSum = entries.reduce(
    (acc, item) => (item.score !== null ? acc + item.configuredWeight : acc),
    0
  );

  const appliedWeights: Record<keyof MatchingWeights, number> = {
    image: 0,
    description: 0,
    location: 0,
    time: 0
  };

  let weightedSum = 0;
  if (availableWeightSum > 0) {
    for (const item of entries) {
      if (item.score !== null) {
        const normalized = item.configuredWeight / availableWeightSum;
        appliedWeights[item.key] = Number(normalized.toFixed(4));
        weightedSum += item.score * normalized;
      }
    }
  }

  // Cap score below threshold if timeline is physically impossible
  let overallScore = Math.round(Math.max(0, Math.min(100, weightedSum)));
  if (impossibleTimeline) {
    overallScore = Math.min(overallScore, 40);
  }

  const evidenceCoveragePercent = Math.round(availableWeightSum * 100);
  const band: MatchScoreBreakdown['band'] =
    overallScore >= config.thresholds.strongCandidate
      ? 'strong_candidate'
      : overallScore >= config.thresholds.possibleCandidate
        ? 'possible_candidate'
        : 'low_similarity';

  return {
    overallScore,
    band,
    isHeuristicNotice:
      'Heuristic similarity score only — ownership must be verified via confidential evidence and finder/admin confirmation.',
    evidenceCoveragePercent,
    components: {
      image: {
        score: scores.image,
        weightApplied: appliedWeights.image,
        configuredWeight: weights.image
      },
      description: {
        score: scores.description,
        weightApplied: appliedWeights.description,
        configuredWeight: weights.description
      },
      location: {
        score: scores.location,
        weightApplied: appliedWeights.location,
        configuredWeight: weights.location
      },
      time: {
        score: scores.time,
        weightApplied: appliedWeights.time,
        configuredWeight: weights.time
      }
    }
  };
}

/**
 * Matching Detective Agent: fuses multi-agent evidence into a ranked match breakdown,
 * human-readable explanation, and interactive EvidenceNodes for the Investigation Room.
 */
export function runMatchingDetective(input: MatchingInput): MatchingOutput {
  const start = Date.now();
  const breakdown = calculateWeightedMatchBreakdown(
    {
      image: input.imageScore,
      description: input.descriptionScore,
      location: input.locationScore,
      time: input.timeScore
    },
    input.weights ?? config.weights,
    input.timelineResult.impossibleTimeline
  );

  const matchingTraits = Array.from(
    new Set([
      ...(input.visionComparison?.matchingVisualTraits ?? []),
      ...input.semanticComparison.matchingCharacteristics
    ])
  );

  const conflictingTraits = Array.from(
    new Set([
      ...(input.visionComparison?.conflictingVisualTraits ?? []),
      ...input.semanticComparison.contradictoryEvidence,
      ...(input.timelineResult.impossibleTimeline ? [input.timelineResult.summary] : [])
    ])
  );

  const evidenceNodes: EvidenceNode[] = [];

  if (input.visionComparison) {
    evidenceNodes.push({
      id: 'node-visual',
      type: 'visual',
      label: 'Visual Evidence Alignment',
      detail: input.visionComparison.rationale,
      scoreImpact: input.visionComparison.similarityScore,
      isMatch: input.visionComparison.similarityScore >= 65
    });
  }

  evidenceNodes.push({
    id: 'node-semantic',
    type: 'semantic',
    label: 'Description & Synonym Analysis',
    detail: input.semanticComparison.rationale,
    scoreImpact: input.semanticComparison.similarityScore,
    isMatch: input.semanticComparison.similarityScore >= 65
  });

  evidenceNodes.push({
    id: 'node-location',
    type: 'location',
    label: 'Geographic Proximity',
    detail: input.locationResult.summary,
    scoreImpact: input.locationResult.score,
    isMatch: input.locationResult.score >= 65
  });

  evidenceNodes.push({
    id: 'node-timeline',
    type: 'timeline',
    label: 'Timeline Compatibility',
    detail: input.timelineResult.summary,
    scoreImpact: input.timelineResult.score,
    isMatch: input.timelineResult.compatible
  });

  conflictingTraits.forEach((conflict, idx) => {
    evidenceNodes.push({
      id: `node-conflict-${idx}`,
      type: 'conflict',
      label: 'Conflicting Evidence',
      detail: conflict,
      scoreImpact: -15,
      isMatch: false
    });
  });

  const bandLabel =
    breakdown.band === 'strong_candidate'
      ? 'Strong Candidate'
      : breakdown.band === 'possible_candidate'
        ? 'Possible Candidate'
        : 'Low Similarity';

  const explanation = `${bandLabel} (${breakdown.overallScore}/100 across ${breakdown.evidenceCoveragePercent}% evidence coverage). ${
    matchingTraits.length > 0 ? `Key corroborating signals: ${matchingTraits.slice(0, 3).join('; ')}.` : ''
  }${conflictingTraits.length > 0 ? ` Conflicts noted: ${conflictingTraits.join('; ')}.` : ''}`;

  return {
    breakdown,
    explanation,
    matchingTraits,
    conflictingTraits,
    evidenceNodes,
    event: {
      id: `evt-match-${Date.now()}`,
      agent: 'MatchingDetective',
      status: 'completed',
      summary: `${bandLabel} (${breakdown.overallScore}/100, coverage ${breakdown.evidenceCoveragePercent}%).`,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      mode: 'deterministic'
    }
  };
}
