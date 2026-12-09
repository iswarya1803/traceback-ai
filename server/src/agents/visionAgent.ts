import type {
  AgentEvent,
  FoundReport,
  LostReport,
  VisionAnalysisResult,
  VisionComparisonResult
} from '../schemas/domain.js';
import { getAIProvider, type AIMode } from '../services/geminiClient.js';
import { parseAndValidateImageDataUrl } from '../utils/security.js';
import type { ItemCategory } from '../schemas/domain.js';

export interface VisionAnalyzeInput {
  imageDataUrl: string;
  hintCategory?: ItemCategory;
  hintDescription?: string;
}

export async function runVisionExtraction(input: VisionAnalyzeInput): Promise<{
  analysis: VisionAnalysisResult;
  mode: AIMode;
  cached: boolean;
}> {
  const validated = parseAndValidateImageDataUrl(input.imageDataUrl);
  const ai = getAIProvider();
  const res = await ai.analyzeImage({
    base64: validated.base64,
    mimeType: validated.mimeType,
    hintCategory: input.hintCategory,
    hintDescription: input.hintDescription
  });
  return { analysis: res.data, mode: res.mode, cached: res.cached };
}

export interface VisionCompareOutput {
  score: number | null;
  comparison: VisionComparisonResult | null;
  event: AgentEvent;
  mode: AIMode | 'deterministic';
}

/**
 * Vision Detective Agent: compares uploaded item images and visual attributes.
 * Returns score=null if neither report has an image so the Matching Agent
 * can redistribute weights and report accurate evidence coverage.
 */
export async function runVisionDetective(
  lost: LostReport,
  found: FoundReport
): Promise<VisionCompareOutput> {
  const start = Date.now();
  const hasLostImg = Boolean(lost.imageDataUrl);
  const hasFoundImg = Boolean(found.imageDataUrl);

  if (!hasLostImg && !hasFoundImg) {
    return {
      score: null,
      comparison: null,
      mode: 'deterministic',
      event: {
        id: `evt-vis-${Date.now()}`,
        agent: 'VisionDetective',
        status: 'warning',
        summary: 'No images attached to either report; visual weight redistributed.',
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - start,
        mode: 'deterministic'
      }
    };
  }

  let lostImg: { base64: string; mimeType: string } | undefined;
  let foundImg: { base64: string; mimeType: string } | undefined;
  try {
    if (lost.imageDataUrl) {
      const parsed = parseAndValidateImageDataUrl(lost.imageDataUrl);
      lostImg = { base64: parsed.base64, mimeType: parsed.mimeType };
    }
    if (found.imageDataUrl) {
      const parsed = parseAndValidateImageDataUrl(found.imageDataUrl);
      foundImg = { base64: parsed.base64, mimeType: parsed.mimeType };
    }
  } catch {
    // Ignore malformed optional preview URLs; proceed with available metadata
  }

  const ai = getAIProvider();
  const res = await ai.compareVision({
    lostItem: {
      itemName: lost.itemName,
      color: lost.color,
      brand: lost.brand,
      description: lost.description,
      imageBase64: lostImg?.base64,
      mimeType: lostImg?.mimeType,
      analysis: lost.visionAnalysis
    },
    foundItem: {
      itemName: found.itemName,
      color: found.color,
      brand: found.brand,
      description: found.description,
      imageBase64: foundImg?.base64,
      mimeType: foundImg?.mimeType,
      analysis: found.visionAnalysis
    }
  });

  // Penalize slightly if only one side has an image, noting partial visual coverage
  const adjustedScore =
    hasLostImg && hasFoundImg
      ? res.data.similarityScore
      : Math.round(res.data.similarityScore * 0.9);

  return {
    score: adjustedScore,
    comparison: { ...res.data, similarityScore: adjustedScore },
    mode: res.mode,
    event: {
      id: `evt-vis-${Date.now()}`,
      agent: 'VisionDetective',
      status: 'completed',
      summary: `Visual similarity ${adjustedScore}/100 (${hasLostImg && hasFoundImg ? 'dual-image' : 'single-image'} inspection${res.cached ? ', cached' : ''}).`,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      mode: res.mode
    }
  };
}
