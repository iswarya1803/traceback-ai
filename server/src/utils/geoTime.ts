import type { GeoPoint } from '../schemas/domain.js';

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Computes exact great-circle distance in meters using the Haversine formula.
 */
export function calculateDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export interface LocationComparisonResult {
  distanceMeters: number;
  score: number;
  summary: string;
}

/**
 * Evaluates geographic proximity between lost and found locations deterministically.
 * - <= 100m: 98-100
 * - <= 500m: 85-97
 * - <= 2000m: 65-84
 * - <= 10000m: 35-64
 * - > 10000m: decays toward 0
 */
export function evaluateLocationProximity(lost: GeoPoint, found: GeoPoint): LocationComparisonResult {
  const distanceMeters = calculateDistanceMeters(lost, found);

  let score: number;
  if (distanceMeters <= 100) {
    score = Math.round(100 - (distanceMeters / 100) * 4);
  } else if (distanceMeters <= 500) {
    score = Math.round(96 - ((distanceMeters - 100) / 400) * 11);
  } else if (distanceMeters <= 2000) {
    score = Math.round(85 - ((distanceMeters - 500) / 1500) * 20);
  } else if (distanceMeters <= 10000) {
    score = Math.round(65 - ((distanceMeters - 2000) / 8000) * 35);
  } else {
    score = Math.max(0, Math.round(30 - ((distanceMeters - 10000) / 40000) * 30));
  }

  const formattedDist =
    distanceMeters < 1000 ? `${distanceMeters} m` : `${(distanceMeters / 1000).toFixed(2)} km`;

  return {
    distanceMeters,
    score,
    summary: `${formattedDist} apart (${lost.label} vs ${found.label})`
  };
}

export interface TimelineComparisonResult {
  compatible: boolean;
  impossibleTimeline: boolean;
  deltaHours: number;
  score: number;
  summary: string;
}

const CLOCK_SKEW_GRACE_MINUTES = 15;

/**
 * Deterministically evaluates whether lostAt and foundAt timestamps are compatible.
 * If an item was found more than 15 minutes BEFORE it was reported lost, flags an impossible timeline.
 */
export function evaluateTimelineCompatibility(lostAtIso: string, foundAtIso: string): TimelineComparisonResult {
  const lostMs = Date.parse(lostAtIso);
  const foundMs = Date.parse(foundAtIso);

  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return {
      compatible: false,
      impossibleTimeline: false,
      deltaHours: 0,
      score: 0,
      summary: 'Invalid timestamp provided for timeline comparison.'
    };
  }

  const diffMinutes = (foundMs - lostMs) / (1000 * 60);
  const deltaHours = Number((diffMinutes / 60).toFixed(2));

  if (diffMinutes < -CLOCK_SKEW_GRACE_MINUTES) {
    return {
      compatible: false,
      impossibleTimeline: true,
      deltaHours,
      score: 0,
      summary: `Impossible timeline: item reported found ${Math.abs(deltaHours).toFixed(1)} hours before it was lost.`
    };
  }

  const absHours = Math.max(0, deltaHours);
  let score: number;
  if (absHours <= 2) {
    score = 98;
  } else if (absHours <= 12) {
    score = Math.round(96 - ((absHours - 2) / 10) * 10);
  } else if (absHours <= 48) {
    score = Math.round(86 - ((absHours - 12) / 36) * 20);
  } else if (absHours <= 168) {
    score = Math.round(66 - ((absHours - 48) / 120) * 30);
  } else {
    score = Math.max(10, Math.round(36 - ((absHours - 168) / 500) * 26));
  }

  const directionText =
    diffMinutes < 0
      ? 'within 15-minute clock tolerance'
      : absHours < 1
        ? `found ${Math.round(diffMinutes)} minutes after loss`
        : `found ${absHours.toFixed(1)} hours after loss`;

  return {
    compatible: true,
    impossibleTimeline: false,
    deltaHours,
    score,
    summary: `Compatible timeline (${directionText}).`
  };
}
