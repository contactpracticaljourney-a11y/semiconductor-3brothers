import { useEffect, useRef } from 'react';

export interface HeterojunctionLabState {
  hasN: boolean;
  hasP: boolean;
  joined: boolean;
}

interface HeterojunctionLabProps {
  state: HeterojunctionLabState;
  onAddN: () => void;
  onAddP: () => void;
  onJoin: () => void;
  onReset: () => void;
}

export function HeterojunctionLab({
  state,
  onAddN,
  onAddP,
  onJoin,
  onReset,
}: HeterojunctionLabProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const animRef = useRef({
    nAlpha: state.hasN ? 1 : 0,
    pAlpha: state.hasP ? 1 : 0,
    joinProgress: state.joined ? 1 : 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(240, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let rafId = 0;
    let lastTime = performance.now();

    const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const cur = stateRef.current;
      const anim = animRef.current;

      const stepRate = reducedMotion ? 20 : 3.2;
      const joinRate = reducedMotion ? 20 : 1.15;

      anim.nAlpha += ((cur.hasN ? 1 : 0) - anim.nAlpha) * Math.min(1, dt * stepRate * 2);
      anim.pAlpha += ((cur.hasP ? 1 : 0) - anim.pAlpha) * Math.min(1, dt * stepRate * 2);

      if (cur.joined) {
        anim.joinProgress = Math.min(1, anim.joinProgress + dt * joinRate);
      } else {
        anim.joinProgress = Math.max(0, anim.joinProgress - dt * joinRate * 2.5);
      }

      const tJoin = easeOutCubic(anim.joinProgress);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background
      ctx.fillStyle = '#090F1D';
      ctx.fillRect(0, 0, width, height);

      // Subtle reference grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 40; gy < height; gy += 44) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const centerX = width * 0.5;
      const padX = Math.max(28, width * 0.055);
      const topY = 58;
      const bottomY = height - 42;
      const plotH = Math.max(140, bottomY - topY);

      // Gap separation when isolated vs closed when joined
      const halfGap = (1 - tJoin) * 28;
      const nLeft = padX;
      const nRight = centerX - halfGap;
      const pLeft = centerX + halfGap;
      const pRight = width - padX;

      // Vertical energy levels (smaller Y = higher electron energy)
      const efTargetY = topY + plotH * 0.52;

      // N-Type has WIDER Band Gap (Eg_N > Eg_P)
      const nGapPx = plotH * 0.56;
      const pGapPx = plotH * 0.34;

      // Isolated flat positions
      const nEcBulkY = efTargetY - nGapPx * 0.12;
      const nEvBulkY = nEcBulkY + nGapPx;

      const pEvBulkY = efTargetY + pGapPx * 0.14;
      const pEcBulkY = pEvBulkY - pGapPx;

      // Junction bending amplitudes: N-type bands go UP (-), P-type bands go DOWN (+)
      const nUpShift = plotH * 0.21 * tJoin;
      const pDownShift = plotH * 0.21 * tJoin;

      const bendWeight = (distNorm: number) => {
        // Smooth quadratic depletion bend near interface (distNorm = 0 at junction, 1 at outer edge)
        const d = Math.max(0, Math.min(1, 1 - distNorm * 1.45));
        return d * d;
      };

      // Blank State Prompt
      if (anim.nAlpha < 0.04 && anim.pAlpha < 0.04) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(centerX, topY);
        ctx.lineTo(centerX, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 15px "Bricolage Grotesque", sans-serif';
        ctx.fillText(
          'Blank Band Diagram Stage — Click N and P to Add Semiconductors',
          centerX,
          height * 0.48
        );
        ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#64748B';
        ctx.fillText(
          'N-Type (Wide Bandgap) and P-Type (Narrow Bandgap) will appear before joining.',
          centerX,
          height * 0.55
        );

        ctx.restore();
        rafId = requestAnimationFrame(draw);
        return;
      }

      // Draw N-Type (Left Side, Wider Band Gap)
      if (anim.nAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = anim.nAlpha;

        const samples = 48;
        const ecPts: Array<{ x: number; y: number }> = [];
        const evPts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i <= samples; i++) {
          const u = i / samples; // 0 = outer left, 1 = junction right edge
          const x = nLeft + u * (nRight - nLeft);
          const distFromInterface = 1 - u;
          const shift = -nUpShift * bendWeight(distFromInterface);
          ecPts.push({ x, y: nEcBulkY + shift });
          evPts.push({ x, y: nEvBulkY + shift });
        }

        // Fill Conduction Band region (above Ec)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.beginPath();
        ctx.moveTo(nLeft, topY);
        ctx.lineTo(nRight, topY);
        for (let i = ecPts.length - 1; i >= 0; i--) {
          ctx.lineTo(ecPts[i].x, ecPts[i].y);
        }
        ctx.closePath();
        ctx.fill();

        // Fill Valence Band region (below Ev)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
        ctx.beginPath();
        ctx.moveTo(nLeft, bottomY);
        for (let i = 0; i < evPts.length; i++) {
          ctx.lineTo(evPts[i].x, evPts[i].y);
        }
        ctx.lineTo(nRight, bottomY);
        ctx.closePath();
        ctx.fill();

        // Ec_N Curve
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ecPts.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.stroke();

        // Ev_N Curve
        ctx.strokeStyle = '#0EA5E9';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        evPts.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.stroke();

        // Band Gap Bracket Eg_N on left
        const bracketX = nLeft + 18;
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bracketX, nEcBulkY);
        ctx.lineTo(bracketX, nEvBulkY);
        ctx.stroke();
        ctx.fillStyle = '#BAE6FD';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          'Eg(N) = 2.00 eV (Larger)',
          bracketX + 7,
          (nEcBulkY + nEvBulkY) / 2 - 4
        );

        // Labels for Ec_N and Ev_N
        ctx.fillStyle = '#7DD3FC';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillText('Ec(N)', nLeft + 8, nEcBulkY - 7);
        ctx.fillText('Ev(N)', nLeft + 8, nEvBulkY + 14);

        // Region Header
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38BDF8';
        ctx.font = '700 13px "Bricolage Grotesque", sans-serif';
        ctx.fillText(
          'N-Type (Wide Bandgap)',
          (nLeft + nRight) / 2,
          26
        );

        // Isolated N-Type Fermi Level before full join
        if (tJoin < 0.98) {
          ctx.save();
          ctx.globalAlpha = anim.nAlpha * (1 - tJoin);
          const isoEfN = nEcBulkY + nGapPx * 0.12;
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(nLeft, isoEfN);
          ctx.lineTo(nRight, isoEfN);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#6EE7B7';
          ctx.textAlign = 'right';
          ctx.font = '600 10.5px "IBM Plex Mono", monospace';
          ctx.fillText('Ef(N)', nRight - 6, isoEfN - 6);
          ctx.restore();
        }

        // Animated majority electrons (e-) near Ec_N
        const phase = now * 0.0018;
        for (let k = 0; k < 4; k++) {
          const u = 0.14 + k * 0.16;
          const x = nLeft + u * (nRight - nLeft) + Math.sin(phase + k * 1.4) * 5;
          const distFromInterface = 1 - u;
          const shift = -nUpShift * bendWeight(distFromInterface);
          const y = nEcBulkY + shift - 12 - (k % 2) * 9;
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#090F1D';
          ctx.font = '700 8px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('−', x, y + 2.8);
        }

        // Upward Arrow Callout when joined
        if (tJoin > 0.15) {
          ctx.save();
          ctx.globalAlpha = anim.nAlpha * tJoin;
          const arrowX = nRight - 36;
          const arrowBottomY = nEcBulkY - 8;
          const arrowTopY = arrowBottomY - 38;
          ctx.strokeStyle = '#38BDF8';
          ctx.fillStyle = '#38BDF8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(arrowX, arrowBottomY);
          ctx.lineTo(arrowX, arrowTopY);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(arrowX, arrowTopY - 5);
          ctx.lineTo(arrowX - 5, arrowTopY + 4);
          ctx.lineTo(arrowX + 5, arrowTopY + 4);
          ctx.closePath();
          ctx.fill();

          ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('N-Type Bands Move UP', arrowX - 10, arrowTopY + 12);
          ctx.restore();
        }

        ctx.restore();
      }

      // Draw P-Type (Right Side, Smaller Band Gap)
      if (anim.pAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = anim.pAlpha;

        const samples = 48;
        const ecPts: Array<{ x: number; y: number }> = [];
        const evPts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i <= samples; i++) {
          const u = i / samples; // 0 = junction left edge, 1 = outer right
          const x = pLeft + u * (pRight - pLeft);
          const distFromInterface = u;
          const shift = pDownShift * bendWeight(distFromInterface);
          ecPts.push({ x, y: pEcBulkY + shift });
          evPts.push({ x, y: pEvBulkY + shift });
        }

        // Fill Conduction Band region (above Ec_P)
        ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        ctx.beginPath();
        ctx.moveTo(pLeft, topY);
        ctx.lineTo(pRight, topY);
        for (let i = ecPts.length - 1; i >= 0; i--) {
          ctx.lineTo(ecPts[i].x, ecPts[i].y);
        }
        ctx.closePath();
        ctx.fill();

        // Fill Valence Band region (below Ev_P)
        ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        ctx.beginPath();
        ctx.moveTo(pLeft, bottomY);
        for (let i = 0; i < evPts.length; i++) {
          ctx.lineTo(evPts[i].x, evPts[i].y);
        }
        ctx.lineTo(pRight, bottomY);
        ctx.closePath();
        ctx.fill();

        // Ec_P Curve
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ecPts.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.stroke();

        // Ev_P Curve
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        evPts.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.stroke();

        // Band Gap Bracket Eg_P on right
        const bracketX = pRight - 18;
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bracketX, pEcBulkY);
        ctx.lineTo(bracketX, pEvBulkY);
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          'Eg(P) = 1.42 eV (Smaller)',
          bracketX - 7,
          (pEcBulkY + pEvBulkY) / 2 + 4
        );

        // Labels for Ec_P and Ev_P
        ctx.fillStyle = '#FCD34D';
        ctx.fillText('Ec(P)', pRight - 8, pEcBulkY - 7);
        ctx.fillText('Ev(P)', pRight - 8, pEvBulkY + 14);

        // Region Header
        ctx.textAlign = 'center';
        ctx.fillStyle = '#F59E0B';
        ctx.font = '700 13px "Bricolage Grotesque", sans-serif';
        ctx.fillText(
          'P-Type (Narrow Bandgap)',
          (pLeft + pRight) / 2,
          26
        );

        // Isolated P-Type Fermi Level before full join
        if (tJoin < 0.98) {
          ctx.save();
          ctx.globalAlpha = anim.pAlpha * (1 - tJoin);
          const isoEfP = pEvBulkY - pGapPx * 0.14;
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(pLeft, isoEfP);
          ctx.lineTo(pRight, isoEfP);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#6EE7B7';
          ctx.textAlign = 'left';
          ctx.font = '600 10.5px "IBM Plex Mono", monospace';
          ctx.fillText('Ef(P)', pLeft + 6, isoEfP - 6);
          ctx.restore();
        }

        // Animated majority holes (h+) near Ev_P
        const phase = now * 0.0018;
        for (let k = 0; k < 4; k++) {
          const u = 0.28 + k * 0.16;
          const x = pLeft + u * (pRight - pLeft) + Math.cos(phase + k * 1.3) * 5;
          const shift = pDownShift * bendWeight(u);
          const y = pEvBulkY + shift + 13 + (k % 2) * 9;
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#FDE68A';
          ctx.font = '700 8px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('+', x, y + 2.8);
        }

        // Downward Arrow Callout when joined
        if (tJoin > 0.15) {
          ctx.save();
          ctx.globalAlpha = anim.pAlpha * tJoin;
          const arrowX = pLeft + 36;
          const arrowTopY = pEvBulkY + 8;
          const arrowBottomY = arrowTopY + 38;
          ctx.strokeStyle = '#F59E0B';
          ctx.fillStyle = '#F59E0B';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(arrowX, arrowTopY);
          ctx.lineTo(arrowX, arrowBottomY);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(arrowX, arrowBottomY + 5);
          ctx.lineTo(arrowX - 5, arrowBottomY - 4);
          ctx.lineTo(arrowX + 5, arrowBottomY - 4);
          ctx.closePath();
          ctx.fill();

          ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('P-Type Bands Move DOWN', arrowX + 10, arrowBottomY - 8);
          ctx.restore();
        }

        ctx.restore();
      }

      // Joined Interface, Aligned Fermi Level & Band Offset Steps
      if (tJoin > 0.05) {
        ctx.save();
        ctx.globalAlpha = tJoin;

        // Vertical Junction Interface Line
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(centerX, topY - 4);
        ctx.lineTo(centerX, bottomY + 4);
        ctx.stroke();

        // Single Equilibrium Fermi Level EF
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(nLeft, efTargetY);
        ctx.lineTo(pRight, efTargetY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#6EE7B7';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Aligned Fermi Level (Ef)', centerX, efTargetY - 7);

        // Conduction & Valence Discontinuity Markers at Junction
        const ecNAtJunc = nEcBulkY - nUpShift;
        const ecPAtJunc = pEcBulkY + pDownShift;
        const evNAtJunc = nEvBulkY - nUpShift;
        const evPAtJunc = pEvBulkY + pDownShift;

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(centerX, ecNAtJunc);
        ctx.lineTo(centerX, ecPAtJunc);
        ctx.moveTo(centerX, evPAtJunc);
        ctx.lineTo(centerX, evNAtJunc);
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('ΔEc', centerX + 6, (ecNAtJunc + ecPAtJunc) / 2 + 3);
        ctx.fillText('ΔEv', centerX + 6, (evPAtJunc + evNAtJunc) / 2 + 3);

        ctx.restore();
      }

      // Bottom Status Bar inside Canvas
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      const footerMsg = cur.joined
        ? 'Joined: Fermi level aligns horizontally — N-type bands shift/bend UP while P-type bands shift/bend DOWN.'
        : cur.hasN && cur.hasP
          ? 'Both N-Type (larger bandgap) and P-Type (smaller bandgap) placed — click Join Heterojunction.'
          : 'Use the N and P buttons to place both semiconductors on the stage.';
      ctx.fillText(footerMsg, padX, height - 14);

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col rounded-2xl border border-slate-800 bg-[#0F172A] p-3">
      {/* Top Interactive Controls inside Stage */}
      <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddN}
            disabled={state.hasN}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              state.hasN
                ? 'border border-sky-400/50 bg-sky-400/20 text-sky-200'
                : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
            }`}
          >
            {state.hasN ? 'N-Type Added' : 'N (Wide-Gap N-Type)'}
          </button>

          <button
            type="button"
            onClick={onAddP}
            disabled={state.hasP}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              state.hasP
                ? 'border border-amber-400/50 bg-amber-400/20 text-amber-200'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {state.hasP ? 'P-Type Added' : 'P (Narrow-Gap P-Type)'}
          </button>

          <button
            type="button"
            onClick={onJoin}
            disabled={!state.hasN || !state.hasP || state.joined}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              state.joined
                ? 'border border-emerald-400/50 bg-emerald-400/20 text-emerald-200'
                : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500'
            }`}
          >
            {state.joined ? 'Joined' : 'Join'}
          </button>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
        >
          Reset Blank
        </button>
      </div>

      {/* Live Animated Band Diagram Canvas */}
      <div
        ref={containerRef}
        className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-800/80"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label="Interactive heterojunction band alignment animation"
        />
      </div>
    </div>
  );
}
