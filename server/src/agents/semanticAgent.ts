import type {
  AgentEvent,
  FoundReport,
  LostReport,
  SemanticComparisonResult
} from '../schemas/domain.js';
import { getAIProvider, type AIMode } from '../services/geminiClient.js';

export interface SemanticDetectiveOutput {
  comparison: SemanticComparisonResult;
  event: AgentEvent;
  mode: AIMode;
}

/**
 * Semantic Detective Agent: compares natural-language descriptions, recognizes synonyms,
 * highlights matching traits, and flags contradictory evidence.
 */
export async function runSemanticDetective(
  lost: LostReport,
  found: FoundReport
): Promise<SemanticDetectiveOutput> {
  const start = Date.now();
  const ai = getAIProvider();

  const lostCombined = [lost.description, ...lost.distinguishingFeatures].filter(Boolean).join('. ');
  const foundCombined = found.description; // Strictly NEVER pass found.privateDetails into public matching!

  const res = await ai.compareDescriptions({
    lostText: lostCombined,
    foundText: foundCombined,
    lostMeta: {
      itemName: lost.itemName,
      brand: lost.brand,
      color: lost.color,
      category: lost.category
    },
    foundMeta: {
      itemName: found.itemName,
      brand: found.brand,
      color: found.color,
      category: found.category
    }
  });

  return {
    comparison: res.data,
    mode: res.mode,
    event: {
      id: `evt-sem-${Date.now()}`,
      agent: 'SemanticDetective',
      status: res.data.contradictoryEvidence.length > 0 ? 'warning' : 'completed',
      summary: `Semantic similarity ${res.data.similarityScore}/100; ${res.data.matchingCharacteristics.length} matching traits, ${res.data.contradictoryEvidence.length} contradictions${res.cached ? ' (cached)' : ''}.`,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      mode: res.mode
    }
  };
}
