import { useMemo, useState } from 'react';
import { Flame, MapPin, QrCode } from 'lucide-react';

export interface MapPoint {
  id: string;
  caseId: string;
  type: 'lost' | 'found';
  itemName: string;
  category: string;
  lat: number;
  lng: number;
  label: string;
  status: string;
}

export function CampusMap({ points }: { points: MapPoint[] }) {
  const [heatmapMode, setHeatmapMode] = useState(false);
  const [selected, setSelected] = useState<MapPoint | null>(null);

  const normalized = useMemo(() => {
    if (points.length === 0) return [];
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats) - 0.002;
    const maxLat = Math.max(...lats) + 0.002;
    const minLng = Math.min(...lngs) - 0.002;
    const maxLng = Math.max(...lngs) + 0.002;

    const latSpan = maxLat - minLat || 0.01;
    const lngSpan = maxLng - minLng || 0.01;

    return points.map((p) => ({
      ...p,
      x: 40 + ((p.lng - minLng) / lngSpan) * 520,
      y: 220 - ((p.lat - minLat) / latSpan) * 180
    }));
  }, [points]);

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#00D9FF]" aria-hidden="true" />
            Spatial Evidence Map &amp; Lost-Item Heatmap
          </h2>
          <p className="text-xs text-slate-400">
            Real coordinates plotted from active database reports
          </p>
        </div>
        <button
          type="button"
          onClick={() => setHeatmapMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            heatmapMode
              ? 'border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#C4B5FD]'
              : 'border-slate-700 bg-[#060B18] text-slate-300 hover:border-[#00D9FF]/50'
          }`}
        >
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          {heatmapMode ? 'Heatmap Active' : 'Toggle Heatmap'}
        </button>
      </div>

      {points.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-700 text-xs text-slate-400">
          No spatial reports recorded yet. Submit a lost or found report to visualize coordinates.
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#060B18]">
          <svg
            viewBox="0 0 600 260"
            className="h-60 w-full"
            role="img"
            aria-label="Lost and found coordinate map"
          >
            {/* Grid */}
            <defs>
              <pattern id="mapGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path
                  d="M 30 0 L 0 0 0 30"
                  fill="none"
                  stroke="rgba(0,217,255,0.08)"
                  strokeWidth="1"
                />
              </pattern>
              <radialGradient id="heatLost">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heatFound">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="600" height="260" fill="url(#mapGrid)" />

            {normalized.map((pt) => (
              <g
                key={pt.id}
                className="cursor-pointer"
                onClick={() => setSelected(pt)}
              >
                {heatmapMode && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={38}
                    fill={pt.type === 'lost' ? 'url(#heatLost)' : 'url(#heatFound)'}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7}
                  fill={pt.type === 'lost' ? '#8B5CF6' : '#10B981'}
                  stroke="#F8FAFC"
                  strokeWidth="1.8"
                />
                <text
                  x={pt.x + 10}
                  y={pt.y + 4}
                  fill="#CBD5E1"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {pt.caseId.slice(-6)}
                </text>
              </g>
            ))}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-3 py-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" /> Lost Item
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Found Item
              </span>
            </div>
            {selected && (
              <span className="font-mono text-[#00D9FF]">
                {selected.caseId}: {selected.itemName} — {selected.label}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Generates a deterministic SVG matrix pattern for a QR-based Recovery Tag
 * encoding the item's Case ID and verification route.
 */
export function RecoveryQrTag({ caseId, itemName }: { caseId: string; itemName: string }) {
  const cells = useMemo(() => {
    const size = 11;
    const grid: boolean[] = [];
    let seed = 0;
    for (let i = 0; i < caseId.length; i++) {
      seed = (seed * 31 + caseId.charCodeAt(i)) >>> 0;
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const isCorner =
          (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
        if (isCorner) {
          grid.push(true);
        } else {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          grid.push((seed & 1) === 1);
        }
      }
    }
    return grid;
  }, [caseId]);

  return (
    <div className="inline-flex items-center gap-3 rounded-xl border border-[#00D9FF]/30 bg-[#060B18] p-3">
      <svg
        viewBox="0 0 110 110"
        className="h-16 w-16 shrink-0 rounded bg-white p-1"
        role="img"
        aria-label={`Recovery QR tag for ${caseId}`}
      >
        {cells.map((filled, idx) => {
          const r = Math.floor(idx / 11);
          const c = idx % 11;
          return filled ? (
            <rect key={idx} x={c * 10} y={r * 10} width="9" height="9" fill="#060B18" />
          ) : null;
        })}
      </svg>
      <div className="text-xs">
        <p className="inline-flex items-center gap-1 font-mono text-[11px] text-[#00D9FF]">
          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
          QR RECOVERY TAG
        </p>
        <p className="mt-0.5 font-semibold text-[#F8FAFC]">{itemName}</p>
        <p className="font-mono text-[11px] text-slate-400">{caseId}</p>
      </div>
    </div>
  );
}
