export type CoveredTopicId = 'semiconductor' | 'types' | 'diode';

interface TopicPhysicsDiagramProps {
  topic: CoveredTopicId;
}

export function TopicPhysicsDiagram({ topic }: TopicPhysicsDiagramProps) {
  if (topic === 'semiconductor') {
    return (
      <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-4 lg:p-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-800 pb-2.5 shrink-0">
          <div>
            <h3 className="font-display text-base lg:text-lg font-semibold text-slate-100">
              Energy Band Gap Classification
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Forbidden energy gap (E_g) separates the Valence Band (E_v) and
              Conduction Band (E_c)
            </p>
          </div>
          <span className="font-mono text-xs text-sky-400 tabular-nums whitespace-nowrap">
            Si E_g = 1.12 eV
          </span>
        </div>

        <svg
          viewBox="0 0 540 245"
          preserveAspectRatio="xMidYMid meet"
          className="my-2 min-h-0 w-full flex-1"
          role="img"
          aria-label="Energy band gap comparison between conductor, semiconductor, and insulator"
        >
          {/* Conductor */}
          <g transform="translate(30, 30)">
            <rect
              x="0"
              y="24"
              width="120"
              height="74"
              rx="6"
              fill="#0284C7"
              fillOpacity="0.28"
              stroke="#38BDF8"
              strokeWidth="1.5"
            />
            <rect
              x="0"
              y="76"
              width="120"
              height="94"
              rx="6"
              fill="#D97706"
              fillOpacity="0.28"
              stroke="#F59E0B"
              strokeWidth="1.5"
            />
            <text
              x="60"
              y="55"
              textAnchor="middle"
              fill="#BAE6FD"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Conduction
            </text>
            <text
              x="60"
              y="132"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Valence
            </text>
            <text
              x="60"
              y="91"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="10.5"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Overlap (E_g = 0)
            </text>
            <text
              x="60"
              y="202"
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="13"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Conductor
            </text>
          </g>

          {/* Semiconductor */}
          <g transform="translate(210, 30)">
            <rect
              x="0"
              y="16"
              width="120"
              height="60"
              rx="6"
              fill="#0284C7"
              fillOpacity="0.3"
              stroke="#38BDF8"
              strokeWidth="1.8"
            />
            <rect
              x="0"
              y="112"
              width="120"
              height="66"
              rx="6"
              fill="#D97706"
              fillOpacity="0.3"
              stroke="#F59E0B"
              strokeWidth="1.8"
            />
            {/* Band gap arrow */}
            <line
              x1="60"
              y1="78"
              x2="60"
              y2="110"
              stroke="#34D399"
              strokeWidth="1.8"
              strokeDasharray="3 2"
            />
            <text
              x="60"
              y="49"
              textAnchor="middle"
              fill="#BAE6FD"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Conduction
            </text>
            <text
              x="60"
              y="98"
              textAnchor="middle"
              fill="#6EE7B7"
              fontSize="11.5"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              E_g ≈ 1.1 eV
            </text>
            <text
              x="60"
              y="149"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Valence
            </text>
            <text
              x="60"
              y="202"
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="13"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Semiconductor
            </text>
          </g>

          {/* Insulator */}
          <g transform="translate(390, 30)">
            <rect
              x="0"
              y="0"
              width="120"
              height="44"
              rx="6"
              fill="#0284C7"
              fillOpacity="0.22"
              stroke="#38BDF8"
              strokeWidth="1.5"
            />
            <rect
              x="0"
              y="132"
              width="120"
              height="48"
              rx="6"
              fill="#D97706"
              fillOpacity="0.22"
              stroke="#F59E0B"
              strokeWidth="1.5"
            />
            <line
              x1="60"
              y1="48"
              x2="60"
              y2="128"
              stroke="#94A3B8"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x="60"
              y="26"
              textAnchor="middle"
              fill="#BAE6FD"
              fontSize="11.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              Conduction
            </text>
            <text
              x="60"
              y="92"
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
            >
              E_g &gt; 5 eV
            </text>
            <text
              x="60"
              y="160"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="11.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              Valence
            </text>
            <text
              x="60"
              y="202"
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="13"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Insulator
            </text>
          </g>
        </svg>

        <div className="grid shrink-0 grid-cols-3 gap-4 border-t border-slate-800 pt-2.5 text-xs">
          <div>
            <div className="text-slate-400">Silicon (Si)</div>
            <div className="mt-0.5 font-mono font-medium text-slate-100 tabular-nums">
              1.12 eV · 300 K
            </div>
          </div>
          <div>
            <div className="text-slate-400">Germanium (Ge)</div>
            <div className="mt-0.5 font-mono font-medium text-slate-100 tabular-nums">
              0.67 eV · 300 K
            </div>
          </div>
          <div>
            <div className="text-slate-400">Gallium Arsenide</div>
            <div className="mt-0.5 font-mono font-medium text-slate-100 tabular-nums">
              1.42 eV · Direct
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (topic === 'types') {
    return (
      <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-4 lg:p-5">
        <div className="flex shrink-0 items-baseline justify-between gap-4 border-b border-slate-800 pb-2.5">
          <div>
            <h3 className="font-display text-base lg:text-lg font-semibold text-slate-100">
              Extrinsic Doping: N-Type vs. P-Type
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Introducing Group V donors or Group III acceptors into pure
              tetravalent Silicon
            </p>
          </div>
          <span className="font-mono text-xs text-amber-400 tabular-nums whitespace-nowrap">
            Group V vs. Group III
          </span>
        </div>

        <svg
          viewBox="0 0 540 275"
          preserveAspectRatio="xMidYMid meet"
          className="my-2 min-h-0 w-full flex-1"
          role="img"
          aria-label="N-Type pentavalent donor lattice and P-Type trivalent acceptor lattice"
        >
          {/* N-Type Crystal Lattice */}
          <g transform="translate(24, 18)">
            <rect
              x="0"
              y="0"
              width="232"
              height="240"
              rx="10"
              fill="#0B1324"
              stroke="#1E293B"
              strokeWidth="1.5"
            />
            <text
              x="116"
              y="26"
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="13.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              N-Type (Donor: P / As)
            </text>
            {/* Covalent grid lines */}
            <line x1="56" y1="126" x2="176" y2="126" stroke="#334155" strokeWidth="2" />
            <line x1="116" y1="68" x2="116" y2="184" stroke="#334155" strokeWidth="2" />
            {/* Si neighbor atoms */}
            {[
              [116, 68],
              [116, 184],
              [56, 126],
              [176, 126],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="17" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                <text
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Si
                </text>
              </g>
            ))}
            {/* Central Phosphorus +5 donor */}
            <circle cx="116" cy="126" r="22" fill="#0369A1" stroke="#38BDF8" strokeWidth="2" />
            <text
              x="116"
              y="130"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="12"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              P (+5)
            </text>
            {/* Free 5th electron */}
            <circle cx="155" cy="88" r="8" fill="#38BDF8" />
            <text
              x="176"
              y="84"
              fill="#7DD3FC"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
            >
              e⁻ free
            </text>
            <text
              x="116"
              y="222"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Majority Carriers: Electrons (e⁻)
            </text>
          </g>

          {/* P-Type Crystal Lattice */}
          <g transform="translate(284, 18)">
            <rect
              x="0"
              y="0"
              width="232"
              height="240"
              rx="10"
              fill="#0B1324"
              stroke="#1E293B"
              strokeWidth="1.5"
            />
            <text
              x="116"
              y="26"
              textAnchor="middle"
              fill="#F59E0B"
              fontSize="13.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              P-Type (Acceptor: B / Ga)
            </text>
            <line x1="56" y1="126" x2="176" y2="126" stroke="#334155" strokeWidth="2" />
            <line x1="116" y1="68" x2="116" y2="184" stroke="#334155" strokeWidth="2" />
            {[
              [116, 68],
              [116, 184],
              [56, 126],
              [176, 126],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="17" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                <text
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Si
                </text>
              </g>
            ))}
            {/* Central Boron +3 acceptor */}
            <circle cx="116" cy="126" r="22" fill="#B45309" stroke="#F59E0B" strokeWidth="2" />
            <text
              x="116"
              y="130"
              textAnchor="middle"
              fill="#FFFBEB"
              fontSize="12"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              B (+3)
            </text>
            {/* Missing bond Hole */}
            <circle
              cx="155"
              cy="88"
              r="8"
              fill="none"
              stroke="#FB923C"
              strokeWidth="2.4"
              strokeDasharray="3 2"
            />
            <text
              x="174"
              y="84"
              fill="#FDBA74"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
            >
              h⁺ hole
            </text>
            <text
              x="116"
              y="222"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Majority Carriers: Holes (h⁺)
            </text>
          </g>
        </svg>

        <div className="grid shrink-0 grid-cols-2 gap-4 border-t border-slate-800 pt-2.5 text-xs">
          <div>
            <div className="text-slate-400">N-Type Condition</div>
            <div className="mt-0.5 font-mono font-medium text-sky-300 tabular-nums">
              n ≫ p · Donor Impurity (+5)
            </div>
          </div>
          <div>
            <div className="text-slate-400">P-Type Condition</div>
            <div className="mt-0.5 font-mono font-medium text-amber-300 tabular-nums">
              p ≫ n · Acceptor Impurity (+3)
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Topic: 'diode'
  return (
    <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-4 lg:p-5">
      <div className="flex shrink-0 items-baseline justify-between gap-4 border-b border-slate-800 pb-2.5">
        <div>
          <h3 className="font-display text-base lg:text-lg font-semibold text-slate-100">
            P–N Junction Diode &amp; I–V Characteristics
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Unidirectional conduction governed by the depletion barrier potential
            (V_0)
          </p>
        </div>
        <span className="font-mono text-xs text-emerald-400 tabular-nums whitespace-nowrap">
          V_knee ≈ 0.7 V (Si)
        </span>
      </div>

      <svg
        viewBox="0 0 540 275"
        preserveAspectRatio="xMidYMid meet"
        className="my-2 min-h-0 w-full flex-1"
        role="img"
        aria-label="P-N junction diode schematic and current-voltage characteristic curve"
      >
        {/* Top Diode Schematic */}
        <g transform="translate(36, 18)">
          <rect
            x="0"
            y="0"
            width="210"
            height="68"
            rx="8"
            fill="#B45309"
            fillOpacity="0.24"
            stroke="#F59E0B"
            strokeWidth="1.5"
          />
          <rect
            x="258"
            y="0"
            width="210"
            height="68"
            rx="8"
            fill="#0369A1"
            fillOpacity="0.24"
            stroke="#38BDF8"
            strokeWidth="1.5"
          />
          <rect
            x="210"
            y="0"
            width="48"
            height="68"
            fill="#1E293B"
            stroke="#64748B"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
          <text
            x="105"
            y="30"
            textAnchor="middle"
            fill="#FDE68A"
            fontSize="13"
            fontWeight="600"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            P-Region (Anode)
          </text>
          <text
            x="105"
            y="49"
            textAnchor="middle"
            fill="#FDBA74"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            + + + Holes (h⁺)
          </text>
          <text
            x="363"
            y="30"
            textAnchor="middle"
            fill="#BAE6FD"
            fontSize="13"
            fontWeight="600"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            N-Region (Cathode)
          </text>
          <text
            x="363"
            y="49"
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            − − − Electrons (e⁻)
          </text>
          <text
            x="234"
            y="38"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            W_dep
          </text>
        </g>

        {/* Bottom I-V Characteristic Curve */}
        <g transform="translate(50, 108)">
          {/* Axes */}
          <line x1="20" y1="100" x2="420" y2="100" stroke="#475569" strokeWidth="1.5" />
          <line x1="220" y1="8" x2="220" y2="152" stroke="#475569" strokeWidth="1.5" />

          {/* Forward conduction curve */}
          <path
            d="M 220 100 L 278 99 C 296 98, 306 86, 316 56 L 330 14"
            fill="none"
            stroke="#34D399"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Reverse blocking & breakdown */}
          <path
            d="M 220 100 L 92 103 C 76 105, 70 120, 64 148"
            fill="none"
            stroke="#F43F5E"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Knee voltage marker */}
          <circle cx="294" cy="94" r="4" fill="#34D399" />
          <text
            x="342"
            y="36"
            fill="#6EE7B7"
            fontSize="11.5"
            fontWeight="600"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Forward Bias (I rises exponentially)
          </text>
          <text
            x="298"
            y="116"
            fill="#CBD5E1"
            fontSize="10.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            0.7 V
          </text>
          <text
            x="40"
            y="90"
            fill="#FDA4AF"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Reverse Bias (μA leakage)
          </text>
          <text
            x="426"
            y="104"
            fill="#94A3B8"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            +V
          </text>
          <text
            x="226"
            y="16"
            fill="#94A3B8"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            +I
          </text>
        </g>
      </svg>

      <div className="grid shrink-0 grid-cols-3 gap-4 border-t border-slate-800 pt-2.5 text-xs">
        <div>
          <div className="text-slate-400">Forward Bias</div>
          <div className="mt-0.5 font-mono font-medium text-emerald-300 tabular-nums">
            Barrier ↓ · Conducts
          </div>
        </div>
        <div>
          <div className="text-slate-400">Reverse Bias</div>
          <div className="mt-0.5 font-mono font-medium text-rose-300 tabular-nums">
            Barrier ↑ · Blocks
          </div>
        </div>
        <div>
          <div className="text-slate-400">Diode Law</div>
          <div className="mt-0.5 font-mono font-medium text-slate-100 tabular-nums">
            I = I₀(e^(V/nV_T) − 1)
          </div>
        </div>
      </div>
    </div>
  );
}
