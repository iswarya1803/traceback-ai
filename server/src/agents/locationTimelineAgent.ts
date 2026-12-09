import type { AgentEvent, FoundReport, LostReport } from '../schemas/domain.js';
import {
  evaluateLocationProximity,
  evaluateTimelineCompatibility,
  type LocationComparisonResult,
  type TimelineComparisonResult
} from '../utils/geoTime.js';

export interface LocationTimelineOutput {
  location: LocationComparisonResult;
  timeline: TimelineComparisonResult;
  event: AgentEvent;
}

/**
 * Location & Timeline Agent: uses strictly deterministic Haversine distance
 * and timestamp compatibility rules to prevent impossible matches.
 */
export function runLocationTimelineAgent(
  lost: LostReport,
  found: FoundReport
): LocationTimelineOutput {
  const start = Date.now();
  const location = evaluateLocationProximity(lost.location, found.location);
  const timeline = evaluateTimelineCompatibility(lost.lostAt, found.foundAt);

  return {
    location,
    timeline,
    event: {
      id: `evt-loc-${Date.now()}`,
      agent: 'LocationTimeline',
      status: timeline.impossibleTimeline ? 'warning' : 'completed',
      summary: `${location.summary} | ${timeline.summary}`,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      mode: 'deterministic'
    }
  };
}
