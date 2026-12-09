import { describe, expect, it } from 'vitest';
import { calculateWeightedMatchBreakdown } from '@server/agents/matchingAgent';
import {
  calculateDistanceMeters,
  evaluateLocationProximity,
  evaluateTimelineCompatibility
} from '@server/utils/geoTime';

describe('Matching Algorithm & Geo-Temporal Determinism', () => {
  it('computes exact weighted match score (40/30/20/10) and classifies strong candidate', () => {
    const breakdown = calculateWeightedMatchBreakdown({
      image: 90,
      description: 88,
      location: 95,
      time: 90
    });

    // 90*0.4 + 88*0.3 + 95*0.2 + 90*0.1 = 36 + 26.4 + 19 + 9 = 90.4 -> 90
    expect(breakdown.overallScore).toBe(90);
    expect(breakdown.band).toBe('strong_candidate');
    expect(breakdown.evidenceCoveragePercent).toBe(100);
    expect(breakdown.isHeuristicNotice).toContain('Heuristic similarity score');
  });

  it('classifies possible candidate (65-84) and low similarity (<65)', () => {
    const possible = calculateWeightedMatchBreakdown({
      image: 70,
      description: 75,
      location: 80,
      time: 80
    });
    expect(possible.overallScore).toBe(75);
    expect(possible.band).toBe('possible_candidate');

    const low = calculateWeightedMatchBreakdown({
      image: 30,
      description: 40,
      location: 50,
      time: 60
    });
    expect(low.overallScore).toBe(40);
    expect(low.band).toBe('low_similarity');
  });

  it('redistributes weights cleanly when image evidence is missing', () => {
    const breakdown = calculateWeightedMatchBreakdown({
      image: null,
      description: 90,
      location: 90,
      time: 90
    });

    expect(breakdown.evidenceCoveragePercent).toBe(60);
    expect(breakdown.components.image.weightApplied).toBe(0);
    expect(breakdown.components.description.weightApplied).toBeCloseTo(0.5, 2);
    expect(breakdown.components.location.weightApplied).toBeCloseTo(0.3333, 2);
    expect(breakdown.components.time.weightApplied).toBeCloseTo(0.1667, 2);
    expect(breakdown.overallScore).toBe(90);
  });

  it('calculates Haversine distance accurately and scores nearby vs far locations', () => {
    const library = { lat: 17.4449, lng: 78.3498, label: 'Central Library' };
    const cafe = { lat: 17.4454, lng: 78.3502, label: 'Library Cafe' };
    const airport = { lat: 17.2403, lng: 78.4294, label: 'Airport' };

    const nearDist = calculateDistanceMeters(library, cafe);
    expect(nearDist).toBeGreaterThan(40);
    expect(nearDist).toBeLessThan(120);

    const nearLoc = evaluateLocationProximity(library, cafe);
    const farLoc = evaluateLocationProximity(library, airport);

    expect(nearLoc.score).toBeGreaterThan(90);
    expect(farLoc.score).toBeLessThan(20);
  });

  it('detects compatible vs impossible timelines deterministically', () => {
    const lostAt = '2026-12-09T10:00:00.000Z';
    const foundAfter = '2026-12-09T11:30:00.000Z';
    const foundLongBefore = '2026-12-09T06:00:00.000Z';

    const compatible = evaluateTimelineCompatibility(lostAt, foundAfter);
    expect(compatible.compatible).toBe(true);
    expect(compatible.impossibleTimeline).toBe(false);
    expect(compatible.score).toBeGreaterThan(90);

    const impossible = evaluateTimelineCompatibility(lostAt, foundLongBefore);
    expect(impossible.compatible).toBe(false);
    expect(impossible.impossibleTimeline).toBe(true);
    expect(impossible.score).toBe(0);

    const capped = calculateWeightedMatchBreakdown(
      { image: 95, description: 95, location: 95, time: 0 },
      undefined,
      true
    );
    expect(capped.overallScore).toBeLessThanOrEqual(40);
  });
});
