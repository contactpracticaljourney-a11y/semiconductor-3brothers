import { useMemo, useState } from 'react';

export interface ViDataPoint {
  id: string;
  voltage: number;
  current: number;
}

export const SUGGESTED_FORWARD_TEXT = `0.0            0
0.1            0
0.2            0
0.3            0.01
0.4            0.05
0.5            0.15
0.6            0.8
0.7            5
0.8            15
0.9            30
1.0            50`;

export const SUGGESTED_REVERSE_TEXT = `0              0
-1             -2
-2             -2
-3             -2
-4             -2
-5             -2
-6             -2
-7             -2
-8             -2
-9             -2
-10            -2
-11            -2
-12            -2
-13            -2
-14            -2
-15            -2
-16            -2
-17            -2
-18            -2
-19            -2
-20            -2
-21            -5
-22            -15
-23            -40
-24            -100`;

export function parseViTableText(rawText: string): ViDataPoint[] {
  const cleaned = rawText
    .replace(/voltage\s*(\([^)]*\))?/gi, ' ')
    .replace(/current\s*(\([^)]*\))?/gi, ' ');

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const points: ViDataPoint[] = [];

  for (const line of lines) {
    const nums = line
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => Number(t))
      .filter((n) => Number.isFinite(n) && Math.abs(n) <= 5000);

    if (nums.length >= 2) {
      points.push({
        id: `${points.length}-${nums[0]}-${nums[1]}`,
        voltage: nums[0],
        current: nums[1],
      });
    }
  }

  return points.sort((a, b) => a.voltage - b.voltage);
}

interface ViCharacteristicLabProps {
  hasGenerated: boolean;
  forwardPoints: ViDataPoint[];
  reversePoints: ViDataPoint[];
  generationVersion: number;
}

export function ViCharacteristicLab({
  hasGenerated,
  forwardPoints,
  reversePoints,
  generationVersion,
}: ViCharacteristicLabProps) {
  const [hoveredTarget, setHoveredTarget] = useState<{
    bias: 'forward' | 'reverse';
    index: number;
  } | null>(null);

  // Forward Bias Bounds
  const fwdVMax = useMemo(() => {
    if (forwardPoints.length === 0) return 1.0;
    const maxV = Math.max(...forwardPoints.map((p) => p.voltage), 1.0);
    return maxV <= 1.2 ? Number((Math.ceil(maxV * 10) / 10).toFixed(1)) : Math.ceil(maxV * 1.1);
  }, [forwardPoints]);

  const fwdVMin = useMemo(() => {
    if (forwardPoints.length === 0) return 0;
    return Math.min(0, ...forwardPoints.map((p) => p.voltage));
  }, [forwardPoints]);

  const fwdIMax = useMemo(() => {
    if (forwardPoints.length === 0) return 50;
    const maxI = Math.max(...forwardPoints.map((p) => p.current), 10);
    if (maxI <= 10) return 10;
    if (maxI <= 60) return Math.ceil(maxI / 10) * 10;
    return Math.ceil((maxI * 1.1) / 10) * 10;
  }, [forwardPoints]);

  const fwdIMin = useMemo(() => {
    if (forwardPoints.length === 0) return 0;
    return Math.min(0, ...forwardPoints.map((p) => p.current));
  }, [forwardPoints]);

  // Reverse Bias Bounds
  const revVMin = useMemo(() => {
    if (reversePoints.length === 0) return -25;
    const minV = Math.min(...reversePoints.map((p) => p.voltage), -1);
    return minV >= -10 ? -10 : Math.floor((minV - 1) / 5) * 5;
  }, [reversePoints]);

  const revVMax = useMemo(() => {
    if (reversePoints.length === 0) return 0;
    return Math.max(0, ...reversePoints.map((p) => p.voltage));
  }, [reversePoints]);

  const revIMin = useMemo(() => {
    if (reversePoints.length === 0) return -2;
    const minI = Math.min(...reversePoints.map((p) => p.current), -1);
    if (minI >= -1.2) return -2;
    if (minI >= -5) return Math.floor(minI - 0.5);
    return Math.floor(minI * 1.2);
  }, [reversePoints]);

  const revIMax = useMemo(() => {
    if (reversePoints.length === 0) return 0;
    return Math.max(0, ...reversePoints.map((p) => p.current));
  }, [reversePoints]);

  // Forward SVG layout
  const FWD_W = 660;
  const FWD_H = 205;
  const FWD_PAD = { top: 22, right: 26, bottom: 34, left: 54 };
  const fwdPlotW = FWD_W - FWD_PAD.left - FWD_PAD.right;
  const fwdPlotH = FWD_H - FWD_PAD.top - FWD_PAD.bottom;

  const mapFwdX = (v: number) => {
    const span = Math.max(0.1, fwdVMax - fwdVMin);
    return FWD_PAD.left + ((v - fwdVMin) / span) * fwdPlotW;
  };
  const mapFwdY = (i: number) => {
    const span = Math.max(0.1, fwdIMax - fwdIMin);
    return FWD_PAD.top + fwdPlotH - ((i - fwdIMin) / span) * fwdPlotH;
  };

  const forwardPath = useMemo(() => {
    if (forwardPoints.length === 0) return '';
    return forwardPoints
      .map((pt, idx) => {
        const x = mapFwdX(pt.voltage).toFixed(1);
        const y = mapFwdY(pt.current).toFixed(1);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ');
  }, [forwardPoints, fwdVMin, fwdVMax, fwdIMin, fwdIMax]);

  // Reverse SVG layout (0 V on right, negative voltage going left; 0 µA at top, negative current going down)
  const REV_W = 660;
  const REV_H = 205;
  const REV_PAD = { top: 30, right: 52, bottom: 22, left: 26 };
  const revPlotW = REV_W - REV_PAD.left - REV_PAD.right;
  const revPlotH = REV_H - REV_PAD.top - REV_PAD.bottom;

  const mapRevX = (v: number) => {
    const span = Math.max(0.1, revVMax - revVMin);
    return REV_PAD.left + ((v - revVMin) / span) * revPlotW;
  };
  const mapRevY = (i: number) => {
    const span = Math.max(0.1, revIMax - revIMin);
    return REV_PAD.top + ((revIMax - i) / span) * revPlotH;
  };

  const reversePath = useMemo(() => {
    if (reversePoints.length === 0) return '';
    const sortedForRev = [...reversePoints].sort((a, b) => b.voltage - a.voltage);
    return sortedForRev
      .map((pt, idx) => {
        const x = mapRevX(pt.voltage).toFixed(1);
        const y = mapRevY(pt.current).toFixed(1);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ');
  }, [reversePoints, revVMin, revVMax, revIMin, revIMax]);

  const fwdXTicks = useMemo(() => {
    const count = 5;
    const span = fwdVMax - fwdVMin;
    return Array.from({ length: count + 1 }, (_, i) =>
      Number((fwdVMin + (i / count) * span).toFixed(2))
    );
  }, [fwdVMin, fwdVMax]);

  const fwdYTicks = useMemo(() => {
    const count = 5;
    const span = fwdIMax - fwdIMin;
    return Array.from({ length: count + 1 }, (_, i) =>
      Number((fwdIMin + (i / count) * span).toFixed(1))
    );
  }, [fwdIMin, fwdIMax]);

  const revXTicks = useMemo(() => {
    const count = 5;
    const span = revVMax - revVMin;
    return Array.from({ length: count + 1 }, (_, i) =>
      Number((revVMin + (i / count) * span).toFixed(1))
    );
  }, [revVMin, revVMax]);

  const revYTicks = useMemo(() => {
    const count = 4;
    const span = revIMax - revIMin;
    return Array.from({ length: count + 1 }, (_, i) =>
      Number((revIMax - (i / count) * span).toFixed(2))
    );
  }, [revIMin, revIMax]);

  if (!hasGenerated || (forwardPoints.length === 0 && reversePoints.length === 0)) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center">
        <div className="max-w-md space-y-2.5">
          <div className="font-mono text-xs text-sky-400">
            V–I Graph Stage Ready
          </div>
          <h3 className="font-display text-xl font-semibold text-slate-100">
            No Graph Generated Yet
          </h3>
          <p className="text-xs lg:text-sm leading-relaxed text-slate-400">
            Both Forward Bias (Voltage V / Current mA) and Reverse Bias
            (Voltage V / Current µA) boxes start empty. Paste your own values
            or click <span className="text-slate-200 font-medium">Load Suggested</span>,
            then click <span className="text-sky-300 font-medium">Generate Graph</span>.
          </p>
        </div>
      </div>
    );
  }

  const hoveredPoint =
    hoveredTarget?.bias === 'forward'
      ? forwardPoints[hoveredTarget.index]
      : hoveredTarget?.bias === 'reverse'
        ? reversePoints[hoveredTarget.index]
        : null;

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#0F172A] p-4">
      {/* Top Legend & Hover Readout */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2 font-medium text-sky-300">
            <span className="h-2.5 w-2.5 rounded-xs bg-sky-400" />
            <span>Forward Bias ({forwardPoints.length} pts, mA)</span>
          </div>
          <div className="flex items-center gap-2 font-medium text-amber-300">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" />
            <span>Reverse Bias ({reversePoints.length} pts, µA)</span>
          </div>
        </div>

        <div className="font-mono text-[11px] text-slate-300 tabular-nums">
          {hoveredPoint ? (
            <span>
              {hoveredTarget?.bias === 'forward' ? 'Forward' : 'Reverse'} Point: (
              {hoveredPoint.voltage} V, {hoveredPoint.current}{' '}
              {hoveredTarget?.bias === 'forward' ? 'mA' : 'µA'})
            </span>
          ) : (
            <span>Generated Plot #{generationVersion} · Hover points to inspect</span>
          )}
        </div>
      </div>

      {/* Dual Forward & Reverse Graphs */}
      <div className="grid min-h-0 flex-1 grid-rows-2 gap-2.5">
        {/* Forward Bias Graph */}
        <div className="flex min-h-0 flex-col rounded-xl border border-slate-800/90 bg-[#0B1220] px-3 py-2">
          <div className="flex shrink-0 items-baseline justify-between gap-2 pb-1">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Forward Bias V–I Graph
            </h3>
            <span className="font-mono text-[11px] text-sky-300 tabular-nums">
              {forwardPoints.length > 0
                ? `${forwardPoints.length} plotted points (Voltage V vs Current mA)`
                : 'No forward points entered'}
            </span>
          </div>

          {forwardPoints.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
              Enter Forward Bias values on the left to plot this curve.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${FWD_W} ${FWD_H}`}
              preserveAspectRatio="xMidYMid meet"
              className="min-h-0 w-full flex-1"
              role="img"
              aria-label="Forward bias V-I plotted graph"
            >
              {fwdXTicks.map((tick) => {
                const x = mapFwdX(tick);
                return (
                  <g key={`fx-${tick}`}>
                    <line
                      x1={x}
                      y1={FWD_PAD.top}
                      x2={x}
                      y2={FWD_PAD.top + fwdPlotH}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={FWD_PAD.top + fwdPlotH + 15}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {fwdYTicks.map((tick) => {
                const y = mapFwdY(tick);
                return (
                  <g key={`fy-${tick}`}>
                    <line
                      x1={FWD_PAD.left}
                      y1={y}
                      x2={FWD_PAD.left + fwdPlotW}
                      y2={y}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <text
                      x={FWD_PAD.left - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line
                x1={mapFwdX(0)}
                y1={FWD_PAD.top}
                x2={mapFwdX(0)}
                y2={FWD_PAD.top + fwdPlotH}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              <line
                x1={FWD_PAD.left}
                y1={mapFwdY(0)}
                x2={FWD_PAD.left + fwdPlotW}
                y2={mapFwdY(0)}
                stroke="#64748B"
                strokeWidth="1.5"
              />

              {/* Axis Labels */}
              <text
                x={FWD_PAD.left + fwdPlotW / 2}
                y={FWD_H - 5}
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Forward Voltage (V)
              </text>
              <text
                x={14}
                y={FWD_PAD.top + fwdPlotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 14 ${FWD_PAD.top + fwdPlotH / 2})`}
                fill="#CBD5E1"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Current (mA)
              </text>

              {/* Knee Voltage Reference if within axis bounds */}
              {0.7 >= fwdVMin && 0.7 <= fwdVMax && (
                <g>
                  <line
                    x1={mapFwdX(0.7)}
                    y1={FWD_PAD.top + 6}
                    x2={mapFwdX(0.7)}
                    y2={FWD_PAD.top + fwdPlotH}
                    stroke="#34D399"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                    opacity="0.75"
                  />
                  <text
                    x={mapFwdX(0.7) + 4}
                    y={FWD_PAD.top + 14}
                    fill="#6EE7B7"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    Knee ~0.7 V
                  </text>
                </g>
              )}

              {/* Plotted Curve */}
              <path
                d={forwardPath}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Plotted Data Dots */}
              {forwardPoints.map((pt, idx) => {
                const cx = mapFwdX(pt.voltage);
                const cy = mapFwdY(pt.current);
                const isHovered =
                  hoveredTarget?.bias === 'forward' &&
                  hoveredTarget.index === idx;
                return (
                  <g
                    key={`fp-${pt.id}`}
                    className="cursor-pointer"
                    onMouseEnter={() =>
                      setHoveredTarget({ bias: 'forward', index: idx })
                    }
                    onMouseLeave={() => setHoveredTarget(null)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6 : 4}
                      fill={isHovered ? '#F8FAFC' : '#38BDF8'}
                      stroke="#0B1220"
                      strokeWidth="1.6"
                    />
                    {isHovered && (
                      <text
                        x={Math.min(
                          FWD_PAD.left + fwdPlotW - 38,
                          Math.max(FWD_PAD.left + 38, cx)
                        )}
                        y={Math.max(FWD_PAD.top + 14, cy - 10)}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        ({pt.voltage}V, {pt.current}mA)
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Reverse Bias Graph */}
        <div className="flex min-h-0 flex-col rounded-xl border border-slate-800/90 bg-[#0B1220] px-3 py-2">
          <div className="flex shrink-0 items-baseline justify-between gap-2 pb-1">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Reverse Bias V–I Graph
            </h3>
            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
              {reversePoints.length > 0
                ? `${reversePoints.length} plotted points (Voltage V vs Current µA)`
                : 'No reverse points entered'}
            </span>
          </div>

          {reversePoints.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
              Enter Reverse Bias values on the left to plot this curve.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${REV_W} ${REV_H}`}
              preserveAspectRatio="xMidYMid meet"
              className="min-h-0 w-full flex-1"
              role="img"
              aria-label="Reverse bias V-I plotted graph"
            >
              {revXTicks.map((tick) => {
                const x = mapRevX(tick);
                return (
                  <g key={`rx-${tick}`}>
                    <line
                      x1={x}
                      y1={REV_PAD.top}
                      x2={x}
                      y2={REV_PAD.top + revPlotH}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={REV_PAD.top - 7}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {revYTicks.map((tick) => {
                const y = mapRevY(tick);
                return (
                  <g key={`ry-${tick}`}>
                    <line
                      x1={REV_PAD.left}
                      y1={y}
                      x2={REV_PAD.left + revPlotW}
                      y2={y}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <text
                      x={REV_PAD.left + revPlotW + 8}
                      y={y + 3.5}
                      textAnchor="start"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line
                x1={mapRevX(0)}
                y1={REV_PAD.top}
                x2={mapRevX(0)}
                y2={REV_PAD.top + revPlotH}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              <line
                x1={REV_PAD.left}
                y1={mapRevY(0)}
                x2={REV_PAD.left + revPlotW}
                y2={mapRevY(0)}
                stroke="#64748B"
                strokeWidth="1.5"
              />

              {/* Axis Labels */}
              <text
                x={REV_PAD.left + revPlotW / 2}
                y={13}
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Reverse Voltage (V)
              </text>
              <text
                x={REV_W - 11}
                y={REV_PAD.top + revPlotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 ${REV_W - 11} ${REV_PAD.top + revPlotH / 2})`}
                fill="#CBD5E1"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Current (µA)
              </text>

              {/* Plotted Curve */}
              <path
                d={reversePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Plotted Data Dots */}
              {reversePoints.map((pt, idx) => {
                const cx = mapRevX(pt.voltage);
                const cy = mapRevY(pt.current);
                const isHovered =
                  hoveredTarget?.bias === 'reverse' &&
                  hoveredTarget.index === idx;
                return (
                  <g
                    key={`rp-${pt.id}`}
                    className="cursor-pointer"
                    onMouseEnter={() =>
                      setHoveredTarget({ bias: 'reverse', index: idx })
                    }
                    onMouseLeave={() => setHoveredTarget(null)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 6 : 4}
                      fill={isHovered ? '#F8FAFC' : '#F59E0B'}
                      stroke="#0B1220"
                      strokeWidth="1.6"
                    />
                    {isHovered && (
                      <text
                        x={Math.min(
                          REV_PAD.left + revPlotW - 44,
                          Math.max(REV_PAD.left + 44, cx)
                        )}
                        y={
                          cy > REV_PAD.top + revPlotH - 22 ? cy - 10 : cy + 16
                        }
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        ({pt.voltage}V, {pt.current}µA)
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Bottom Summary Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
        <span>
          Forward Bias rises rapidly past the Knee Voltage; Reverse Bias holds a
          steady µA saturation plateau.
        </span>
        <span className="font-mono text-slate-300 tabular-nums">
          Hover any plotted point to read exact (V, I) coordinates
        </span>
      </div>
    </div>
  );
}
