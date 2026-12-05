import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

export type FermiMode = 'intrinsic' | 'n-type' | 'p-type';

interface FermiLevelAnimationProps {
  mode: FermiMode;
  onModeChange: (mode: FermiMode) => void;
  temperature: number;
  onTemperatureChange: (t: number) => void;
  dopingLevel: number;
  onDopingChange: (d: number) => void;
}

interface BandCarrier {
  x: number;
  yOffset: number;
  vx: number;
  phase: number;
  type: 'e' | 'h';
  fromDonorOrAcceptor: boolean;
}

export function FermiLevelAnimation({
  mode,
  onModeChange,
  temperature,
  onTemperatureChange,
  dopingLevel,
  onDopingChange,
}: FermiLevelAnimationProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [autoCycle, setAutoCycle] = useState(false);

  const stateRef = useRef({
    mode,
    temperature,
    dopingLevel,
  });

  useEffect(() => {
    stateRef.current = { mode, temperature, dopingLevel };
  }, [mode, temperature, dopingLevel]);

  // Optional auto-cycle mode for continuous lecture animation
  useEffect(() => {
    if (!autoCycle) return;
    const order: FermiMode[] = ['intrinsic', 'n-type', 'p-type'];
    const id = window.setInterval(() => {
      onModeChange(
        order[(order.indexOf(stateRef.current.mode) + 1) % order.length]
      );
    }, 3400);
    return () => window.clearInterval(id);
  }, [autoCycle, onModeChange]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = container.clientWidth || 640;
    let height = container.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(container.clientWidth, 320);
      height = Math.max(container.clientHeight, 240);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Pre-allocate carriers
    const carriers: BandCarrier[] = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 0.083) % 1,
      yOffset: ((i * 0.37) % 1) * 0.72 + 0.14,
      vx: (0.12 + (i % 5) * 0.035) * (i % 2 === 0 ? 1 : -1),
      phase: i * 0.7,
      type: i < 17 ? 'e' : 'h',
      fromDonorOrAcceptor: i % 3 !== 0,
    }));

    let currentEfNorm = 0.5; // 0 = Ev, 0.5 = midgap, 1 = Ec
    let currentNBlend = 0;
    let currentPBlend = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameId = 0;

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += prefersReducedMotion ? 0 : dt;

      const { mode: curMode, temperature: T, dopingLevel: doping } =
        stateRef.current;

      // Normalized thermal energy kT effect (50K -> sharp, 600K -> broad)
      const tFactor = (T - 50) / 550; // 0 .. 1
      const kT = 0.024 + tFactor * 0.145;

      // Target Fermi level position within band gap (0 = Ev, 1 = Ec)
      // Intrinsic stays at 0.5; N-type rises toward 0.88 - thermal regression; P-type drops toward 0.12 + thermal regression
      const thermalShift = tFactor * 0.19 * (1.15 - doping * 0.4);
      let targetEf = 0.5;
      if (curMode === 'n-type') {
        targetEf = Math.max(0.56, 0.76 + doping * 0.16 - thermalShift);
      } else if (curMode === 'p-type') {
        targetEf = Math.min(0.44, 0.24 - doping * 0.16 + thermalShift);
      }

      const alpha = 1 - Math.exp(-6.0 * dt);
      currentEfNorm += (targetEf - currentEfNorm) * alpha;
      currentNBlend += ((curMode === 'n-type' ? 1 : 0) - currentNBlend) * alpha;
      currentPBlend += ((curMode === 'p-type' ? 1 : 0) - currentPBlend) * alpha;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Layout geometry
      const padL = 56;
      const padR = 28;
      const padT = 36;
      const padB = 34;
      const splitGap = 42;
      const usableW = width - padL - padR - splitGap;
      const leftW = usableW * 0.56;
      const rightX = padL + leftW + splitGap;
      const rightW = usableW * 0.44;
      const plotH = height - padT - padB;

      // Band positions along Y (E increases upward!)
      const bandThickness = plotH * 0.22;
      const ecY = padT + bandThickness; // bottom edge of Conduction Band
      const evY = padT + plotH - bandThickness; // top edge of Valence Band
      const gapH = evY - ecY;
      const midY = (ecY + evY) * 0.5;
      const efY = evY - currentEfNorm * gapH;

      // --- Left Panel: Energy Band Diagram ---
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ENERGY BANDS & CARRIERS', padL, padT - 14);

      // Conduction Band box
      const cbGrad = ctx.createLinearGradient(0, padT, 0, ecY);
      cbGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      cbGrad.addColorStop(1, 'rgba(56, 189, 248, 0.26)');
      ctx.fillStyle = cbGrad;
      ctx.fillRect(padL, padT, leftW, bandThickness);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padL, ecY);
      ctx.lineTo(padL + leftW, ecY);
      ctx.stroke();

      // Valence Band box
      const vbGrad = ctx.createLinearGradient(0, evY, 0, padT + plotH);
      vbGrad.addColorStop(0, 'rgba(245, 158, 11, 0.26)');
      vbGrad.addColorStop(1, 'rgba(245, 158, 11, 0.08)');
      ctx.fillStyle = vbGrad;
      ctx.fillRect(padL, evY, leftW, bandThickness);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padL, evY);
      ctx.lineTo(padL + leftW, evY);
      ctx.stroke();

      // Forbidden gap background
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(padL, ecY, leftW, gapH);

      // Band Labels on left axis
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('Ec', padL - 10, ecY + 4);
      ctx.fillStyle = '#FDBA74';
      ctx.fillText('Ev', padL - 10, evY + 4);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText('Ei', padL - 10, midY + 4);

      // Intrinsic midgap reference Ei
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + leftW, midY);
      ctx.stroke();
      ctx.restore();

      // Donor level Ed (N-Type)
      const edY = ecY + gapH * 0.14;
      if (currentNBlend > 0.03) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * currentNBlend})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(padL + 10, edY);
        ctx.lineTo(padL + leftW - 10, edY);
        ctx.stroke();
        ctx.fillStyle = `rgba(125, 211, 252, ${currentNBlend})`;
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('Ed (Donor Level)', padL + 14, edY - 6);
        ctx.restore();
      }

      // Acceptor level Ea (P-Type)
      const eaY = evY - gapH * 0.14;
      if (currentPBlend > 0.03) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.75 * currentPBlend})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(padL + 10, eaY);
        ctx.lineTo(padL + leftW - 10, eaY);
        ctx.stroke();
        ctx.fillStyle = `rgba(253, 186, 116, ${currentPBlend})`;
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('Ea (Acceptor Level)', padL + 14, eaY + 14);
        ctx.restore();
      }

      // Band region text labels
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
      ctx.fillText('Conduction Band', padL + leftW - 10, padT + 18);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.8)';
      ctx.fillText('Valence Band', padL + leftW - 10, padT + plotH - 10);

      // Animated Carriers inside Conduction & Valence Bands
      const eTargetCount =
        curMode === 'n-type'
          ? Math.round(7 + doping * 9 + tFactor * 4)
          : curMode === 'intrinsic'
          ? Math.round(2 + tFactor * 7)
          : Math.round(1 + tFactor * 4);
      const hTargetCount =
        curMode === 'p-type'
          ? Math.round(7 + doping * 9 + tFactor * 4)
          : curMode === 'intrinsic'
          ? Math.round(2 + tFactor * 7)
          : Math.round(1 + tFactor * 4);

      let eDrawn = 0;
      let hDrawn = 0;
      const speedMult = 0.65 + tFactor * 1.35;

      for (const c of carriers) {
        c.x = (c.x + c.vx * speedMult * dt + 1) % 1;
        const cx = padL + 16 + c.x * (leftW - 32);

        if (c.type === 'e' && eDrawn < eTargetCount) {
          eDrawn++;
          const cy =
            padT +
            10 +
            c.yOffset * (bandThickness - 20) +
            Math.sin(elapsed * 3.2 + c.phase) * 3;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#38BDF8';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx, cy, 8, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
          ctx.fill();
        } else if (c.type === 'h' && hDrawn < hTargetCount) {
          hDrawn++;
          const cy =
            evY +
            10 +
            c.yOffset * (bandThickness - 20) +
            Math.cos(elapsed * 2.9 + c.phase) * 3;
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.strokeStyle = '#FB923C';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Animated Excitation Arrows (vertical thermal jump)
      if (!prefersReducedMotion) {
        const jumpCycle = (elapsed * (0.45 + tFactor * 0.6)) % 1;
        const jumpX = padL + leftW * 0.5;
        const fromY =
          curMode === 'n-type'
            ? edY
            : curMode === 'p-type'
            ? evY
            : evY;
        const toY = curMode === 'p-type' ? eaY : ecY;
        const curJumpY = fromY + (toY - fromY) * jumpCycle;

        ctx.save();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(jumpX, fromY);
        ctx.lineTo(jumpX, toY);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(jumpX, curJumpY, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#34D399';
        ctx.fill();
      }

      // --- Right Panel: Electron Occupation Probability ---
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('OCCUPATION PROBABILITY', rightX, padT - 14);

      // Axes
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(rightX, padT);
      ctx.lineTo(rightX, padT + plotH);
      ctx.lineTo(rightX + rightW, padT + plotH);
      ctx.stroke();

      // Grid lines f(E) = 0.5 and 1.0
      const fHalfX = rightX + rightW * 0.5;
      const fOneX = rightX + rightW - 14;
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(fHalfX, padT);
      ctx.lineTo(fHalfX, padT + plotH);
      ctx.moveTo(fOneX, padT);
      ctx.lineTo(fOneX, padT + plotH);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 10.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('0', rightX, padT + plotH + 16);
      ctx.fillText('0.5', fHalfX, padT + plotH + 16);
      ctx.fillText('1.0', fOneX, padT + plotH + 16);

      // Plot Fermi-Dirac Curve f(E)
      ctx.beginPath();
      const samples = 90;
      for (let i = 0; i <= samples; i++) {
        const y = padT + (i / samples) * plotH;
        // Energy relative to Ef in gap units
        const eRel = (efY - y) / gapH;
        const prob = 1 / (1 + Math.exp(eRel / kT));
        const px = rightX + prob * (fOneX - rightX);
        if (i === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Highlight Conduction Electron tail f(E) above Ec
      ctx.beginPath();
      ctx.moveTo(rightX, padT);
      for (let i = 0; i <= 30; i++) {
        const y = padT + (i / 30) * bandThickness;
        const eRel = (efY - y) / gapH;
        const prob = 1 / (1 + Math.exp(eRel / kT));
        ctx.lineTo(rightX + prob * (fOneX - rightX), y);
      }
      ctx.lineTo(rightX, ecY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fill();

      // Highlight Valence Hole tail 1 - f(E) below Ev
      ctx.beginPath();
      ctx.moveTo(fOneX, evY);
      for (let i = 0; i <= 30; i++) {
        const y = evY + (i / 30) * bandThickness;
        const eRel = (efY - y) / gapH;
        const prob = 1 / (1 + Math.exp(eRel / kT));
        ctx.lineTo(rightX + prob * (fOneX - rightX), y);
      }
      ctx.lineTo(fOneX, padT + plotH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
      ctx.fill();

      // --- Shared Animated Fermi Level (Ef) Line spanning BOTH Panels! ---
      ctx.save();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(padL, efY);
      ctx.lineTo(fHalfX, efY);
      ctx.stroke();
      ctx.restore();

      // Intersection dot at f(Ef) = 0.5
      ctx.beginPath();
      ctx.arc(fHalfX, efY, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#34D399';
      ctx.fill();
      ctx.strokeStyle = '#0B101B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Ef label on left edge
      ctx.fillStyle = '#34D399';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('Ef', padL - 10, efY + 4);

      // Ef badge inside gap
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6EE7B7';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText(
        `Ef (${curMode === 'intrinsic' ? 'Mid-gap' : curMode === 'n-type' ? 'Shifted → Ec' : 'Shifted → Ev'})`,
        padL + 12,
        efY - 7
      );

      ctx.restore();
      frameId = requestAnimationFrame(draw);
    };

    frameId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-slate-700/60 bg-[#0F172A] p-4">
      {/* Top Legend & Live Controls */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Fermi level semiconductor type">
          {(
            [
              { id: 'intrinsic', label: 'Intrinsic' },
              { id: 'n-type', label: 'Extrinsic N-Type' },
              { id: 'p-type', label: 'Extrinsic P-Type' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setAutoCycle(false);
                onModeChange(item.id);
              }}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                mode === item.id
                  ? 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAutoCycle((v) => !v)}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
            autoCycle
              ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-300'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
          }`}
        >
          {autoCycle ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              Pause Cycle
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              Animate All Modes
            </>
          )}
        </button>
      </div>

      {/* Live 60fps Canvas Stage */}
      <div ref={containerRef} className="my-2 min-h-0 flex-1 w-full">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {/* Bottom Interactive Physics Sliders */}
      <div className="grid shrink-0 grid-cols-1 gap-3 border-t border-slate-800 pt-2.5 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1324] px-3.5 py-2 text-xs">
          <span className="text-slate-300 whitespace-nowrap">
            Temperature (T):{' '}
            <span className="font-mono font-semibold text-sky-300 tabular-nums">
              {temperature} K
            </span>
          </span>
          <input
            type="range"
            min={50}
            max={600}
            step={10}
            value={temperature}
            onChange={(e) => onTemperatureChange(parseInt(e.target.value, 10))}
            className="h-1.5 w-28 cursor-pointer accent-sky-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1324] px-3.5 py-2 text-xs">
          <span className="text-slate-300 whitespace-nowrap">
            Doping Level:{' '}
            <span className="font-mono font-semibold text-amber-300 tabular-nums">
              10^{Math.round(14 + dopingLevel * 4)} cm⁻³
            </span>
          </span>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.05}
            disabled={mode === 'intrinsic'}
            value={dopingLevel}
            onChange={(e) => onDopingChange(parseFloat(e.target.value))}
            className="h-1.5 w-28 cursor-pointer accent-amber-400 disabled:opacity-40"
          />
        </label>
      </div>
    </div>
  );
}
