export type HeterojunctionTypeId = 'straddling' | 'staggered' | 'broken';

interface HeterojunctionTypesStageProps {
  selectedType: HeterojunctionTypeId;
  onSelectType: (t: HeterojunctionTypeId) => void;
}

const APPLICATIONS = [
  {
    typeId: 'straddling' as HeterojunctionTypeId,
    title: 'Laser Diodes & High-Brightness LEDs',
    examples: 'AlGaAs / GaAs · InGaN / GaN (Type I)',
    detail:
      'Confines both electrons and holes in the narrow-gap active layer for efficient light emission.',
    accentClass: 'border-sky-500/45 text-sky-300',
  },
  {
    typeId: 'straddling' as HeterojunctionTypeId,
    title: 'HEMTs (High-Speed 5G & Radar Transistors)',
    examples: 'AlGaN / GaN · AlGaAs / GaAs (Type I)',
    detail:
      'Creates a high-mobility 2D electron gas (2DEG) channel with minimal impurity scattering.',
    accentClass: 'border-sky-500/45 text-sky-300',
  },
  {
    typeId: 'staggered' as HeterojunctionTypeId,
    title: 'Multi-Junction Solar Cells & Photodetectors',
    examples: 'InP / GaAsSb · CdTe / CdSe (Type II)',
    detail:
      'Separates photogenerated electrons and holes across the staggered interface to prevent recombination.',
    accentClass: 'border-amber-500/45 text-amber-300',
  },
  {
    typeId: 'broken' as HeterojunctionTypeId,
    title: 'Tunnel FETs & Infrared Sensors',
    examples: 'InAs / GaSb (Type III)',
    detail:
      'Overlapping Ec and Ev allow direct interband tunneling for ultra-low-power switching and IR detection.',
    accentClass: 'border-emerald-500/45 text-emerald-300',
  },
];

export function HeterojunctionTypesStage({
  selectedType,
  onSelectType,
}: HeterojunctionTypesStageProps) {
  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#0F172A] p-4">
      {/* Top Half: All 3 Heterojunction Band Alignment Diagrams */}
      <div className="flex min-h-0 flex-[1.25] flex-col rounded-xl border border-slate-800 bg-[#0B1220] p-3">
        <div className="mb-1.5 flex shrink-0 items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Band Alignment Diagrams (All 3 Heterojunction Types)
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Click a diagram or card to focus
          </span>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-3 gap-2.5">
          {/* Type I: Straddling Gap */}
          <button
            type="button"
            onClick={() => onSelectType('straddling')}
            className={`flex min-h-0 flex-col rounded-lg border p-2 text-left transition-colors ${
              selectedType === 'straddling'
                ? 'border-sky-400/80 bg-[#122036]'
                : 'border-slate-800 bg-[#0F172A]/80 hover:border-slate-700'
            }`}
          >
            <div className="shrink-0 font-display text-xs font-semibold text-sky-300">
              Type I · Straddling Gap
            </div>
            <svg
              viewBox="0 0 180 135"
              preserveAspectRatio="xMidYMid meet"
              className="my-1 min-h-0 w-full flex-1"
              role="img"
              aria-label="Type I Straddling Gap band alignment diagram"
            >
              {/* Material A (Wide gap) left */}
              <rect x="14" y="10" width="76" height="14" fill="#38BDF8" fillOpacity="0.22" />
              <rect x="14" y="108" width="76" height="18" fill="#38BDF8" fillOpacity="0.22" />
              <line x1="14" y1="24" x2="90" y2="24" stroke="#38BDF8" strokeWidth="2.4" />
              <line x1="14" y1="108" x2="90" y2="108" stroke="#38BDF8" strokeWidth="2.4" />

              {/* Material B (Narrow gap inside A) right */}
              <rect x="90" y="10" width="76" height="36" fill="#F59E0B" fillOpacity="0.22" />
              <rect x="90" y="88" width="76" height="38" fill="#F59E0B" fillOpacity="0.22" />
              <line x1="90" y1="46" x2="166" y2="46" stroke="#FBBF24" strokeWidth="2.4" />
              <line x1="90" y1="88" x2="166" y2="88" stroke="#FBBF24" strokeWidth="2.4" />

              {/* Step interface */}
              <line x1="90" y1="24" x2="90" y2="46" stroke="#CBD5E1" strokeWidth="1.6" />
              <line x1="90" y1="88" x2="90" y2="108" stroke="#CBD5E1" strokeWidth="1.6" />

              {/* Confined Carriers in Material B */}
              <circle cx="128" cy="37" r="4" fill="#38BDF8" />
              <text x="128" y="40" textAnchor="middle" fill="#090F1D" fontSize="8" fontWeight="700">−</text>
              <circle cx="128" cy="97" r="4" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
              <text x="128" y="100" textAnchor="middle" fill="#FDE68A" fontSize="8" fontWeight="700">+</text>

              <text x="20" y="20" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec1</text>
              <text x="20" y="121" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev1</text>
              <text x="142" y="42" fill="#FDE68A" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec2</text>
              <text x="142" y="100" fill="#FDE68A" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev2</text>
              <text x="52" y="69" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono, monospace">Eg1</text>
              <text x="128" y="69" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono, monospace">Eg2</text>
            </svg>
            <div className="shrink-0 font-mono text-[10px] text-slate-400">
              e⁻ &amp; h⁺ confined together
            </div>
          </button>

          {/* Type II: Staggered Gap */}
          <button
            type="button"
            onClick={() => onSelectType('staggered')}
            className={`flex min-h-0 flex-col rounded-lg border p-2 text-left transition-colors ${
              selectedType === 'staggered'
                ? 'border-amber-400/80 bg-[#211A0F]'
                : 'border-slate-800 bg-[#0F172A]/80 hover:border-slate-700'
            }`}
          >
            <div className="shrink-0 font-display text-xs font-semibold text-amber-300">
              Type II · Staggered Gap
            </div>
            <svg
              viewBox="0 0 180 135"
              preserveAspectRatio="xMidYMid meet"
              className="my-1 min-h-0 w-full flex-1"
              role="img"
              aria-label="Type II Staggered Gap band alignment diagram"
            >
              {/* Material A left (higher Ec, higher Ev) */}
              <rect x="14" y="10" width="76" height="16" fill="#38BDF8" fillOpacity="0.22" />
              <rect x="14" y="84" width="76" height="42" fill="#38BDF8" fillOpacity="0.22" />
              <line x1="14" y1="26" x2="90" y2="26" stroke="#38BDF8" strokeWidth="2.4" />
              <line x1="14" y1="84" x2="90" y2="84" stroke="#38BDF8" strokeWidth="2.4" />

              {/* Material B right (lower Ec, lower Ev) */}
              <rect x="90" y="10" width="76" height="44" fill="#F59E0B" fillOpacity="0.22" />
              <rect x="90" y="110" width="76" height="16" fill="#F59E0B" fillOpacity="0.22" />
              <line x1="90" y1="54" x2="166" y2="54" stroke="#FBBF24" strokeWidth="2.4" />
              <line x1="90" y1="110" x2="166" y2="110" stroke="#FBBF24" strokeWidth="2.4" />

              {/* Step interface */}
              <line x1="90" y1="26" x2="90" y2="54" stroke="#CBD5E1" strokeWidth="1.6" />
              <line x1="90" y1="84" x2="90" y2="110" stroke="#CBD5E1" strokeWidth="1.6" />

              {/* Separated Carriers: e- in B, h+ in A */}
              <circle cx="128" cy="45" r="4" fill="#38BDF8" />
              <text x="128" y="48" textAnchor="middle" fill="#090F1D" fontSize="8" fontWeight="700">−</text>
              <circle cx="52" cy="94" r="4" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
              <text x="52" y="97" textAnchor="middle" fill="#FDE68A" fontSize="8" fontWeight="700">+</text>

              <text x="20" y="21" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec1</text>
              <text x="20" y="79" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev1</text>
              <text x="142" y="49" fill="#FDE68A" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec2</text>
              <text x="142" y="122" fill="#FDE68A" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev2</text>
              <text x="52" y="57" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono, monospace">Eg1</text>
              <text x="128" y="84" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono, monospace">Eg2</text>
            </svg>
            <div className="shrink-0 font-mono text-[10px] text-slate-400">
              e⁻ &amp; h⁺ spatially separated
            </div>
          </button>

          {/* Type III: Broken Gap */}
          <button
            type="button"
            onClick={() => onSelectType('broken')}
            className={`flex min-h-0 flex-col rounded-lg border p-2 text-left transition-colors ${
              selectedType === 'broken'
                ? 'border-emerald-400/80 bg-[#0F2421]'
                : 'border-slate-800 bg-[#0F172A]/80 hover:border-slate-700'
            }`}
          >
            <div className="shrink-0 font-display text-xs font-semibold text-emerald-300">
              Type III · Broken Gap
            </div>
            <svg
              viewBox="0 0 180 135"
              preserveAspectRatio="xMidYMid meet"
              className="my-1 min-h-0 w-full flex-1"
              role="img"
              aria-label="Type III Broken Gap band alignment diagram"
            >
              {/* Material A left (high Ev1) */}
              <rect x="14" y="10" width="76" height="12" fill="#38BDF8" fillOpacity="0.22" />
              <rect x="14" y="64" width="76" height="62" fill="#38BDF8" fillOpacity="0.22" />
              <line x1="14" y1="22" x2="90" y2="22" stroke="#38BDF8" strokeWidth="2.4" />
              <line x1="14" y1="64" x2="90" y2="64" stroke="#38BDF8" strokeWidth="2.4" />

              {/* Material B right (Ec2 BELOW Ev1!) */}
              <rect x="90" y="10" width="76" height="70" fill="#34D399" fillOpacity="0.18" />
              <rect x="90" y="114" width="76" height="12" fill="#34D399" fillOpacity="0.22" />
              <line x1="90" y1="80" x2="166" y2="80" stroke="#34D399" strokeWidth="2.4" />
              <line x1="90" y1="114" x2="166" y2="114" stroke="#34D399" strokeWidth="2.4" />

              {/* Tunneling Arrow across broken overlap (Ev1 > Ec2) */}
              <line x1="66" y1="72" x2="112" y2="72" stroke="#F8FAFC" strokeWidth="1.8" strokeDasharray="3 2" />
              <polygon points="116,72 109,68 109,76" fill="#F8FAFC" />

              <text x="20" y="18" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec1</text>
              <text x="20" y="59" fill="#BAE6FD" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev1</text>
              <text x="142" y="76" fill="#6EE7B7" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ec2</text>
              <text x="142" y="124" fill="#6EE7B7" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Ev2</text>
              <text x="90" y="96" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                Ec2 &lt; Ev1
              </text>
            </svg>
            <div className="shrink-0 font-mono text-[10px] text-slate-400">
              Band overlap · Direct tunneling
            </div>
          </button>
        </div>
      </div>

      {/* Bottom Half: Applications & Examples */}
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-800 bg-[#0B1220] p-3">
        <div className="mb-1.5 flex shrink-0 items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Applications &amp; Material Examples
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Matched to Straddling, Staggered &amp; Broken Gaps
          </span>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
          {APPLICATIONS.map((app) => {
            const isHighlighted = app.typeId === selectedType;
            return (
              <div
                key={app.title}
                className={`flex min-h-0 flex-col justify-center rounded-lg border px-3 py-2 transition-colors ${
                  isHighlighted
                    ? `${app.accentClass} bg-[#131F35]`
                    : 'border-slate-800 bg-[#111827]/75 text-slate-300 opacity-80'
                }`}
              >
                <div className="font-display text-xs font-semibold text-slate-100">
                  {app.title}
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-sky-300">
                  {app.examples}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-300">
                  {app.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
