import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { SemiconductorScene3D } from './components/SemiconductorScene3D';
import { LatticeScene3D } from './components/LatticeScene3D';
import { PnBatteryScene3D } from './components/PnBatteryScene3D';
import { JunctionBuilderScene3D } from './components/JunctionBuilderScene3D';
import {
  FermiLevelAnimation,
  type FermiMode,
} from './components/FermiLevelAnimation';
import {
  TopicPhysicsDiagram,
  type CoveredTopicId,
} from './components/TopicPhysicsDiagram';
import {
  ViCharacteristicLab,
  SUGGESTED_FORWARD_TEXT,
  SUGGESTED_REVERSE_TEXT,
  parseViTableText,
  type ViDataPoint,
} from './components/ViCharacteristicLab';
import {
  HeterojunctionLab,
  type HeterojunctionLabState,
} from './components/HeterojunctionLab';
import {
  HeterojunctionTypesStage,
  type HeterojunctionTypeId,
} from './components/HeterojunctionTypesStage';
import type { PhysicsSimulationMode } from './physics/semiconductorAssembly';
import type { LatticeDopingMode } from './physics/latticeStructureAssembly';
import type { BatteryBiasMode } from './physics/pnBatteryAssembly';
import type {
  JunctionBuilderState,
  JunctionFocusProcess,
} from './physics/junctionBuilderAssembly';

type SlideNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

const SLIDE_TABS: Array<{ id: SlideNumber; label: string }> = [
  { id: 1, label: '01 Intro' },
  { id: 2, label: '02 Topics' },
  { id: 3, label: '03 Lattice' },
  { id: 4, label: '04 Battery' },
  { id: 5, label: '05 Fermi' },
  { id: 6, label: '06 P–N Lab' },
  { id: 7, label: '07 V–I' },
  { id: 8, label: '08 Hetero' },
  { id: 9, label: '09 Types' },
  { id: 10, label: '10 Thanks' },
];

const TOPICS_TO_COVER: Array<{
  id: CoveredTopicId;
  index: string;
  title: string;
  summary: string;
  keyPoints: string[];
  linked3DMode: PhysicsSimulationMode;
}> = [
  {
    id: 'semiconductor',
    index: '01',
    title: 'What is a Semiconductor?',
    summary:
      'Crystalline solids whose electrical conductivity sits between conductors and insulators, governed by a narrow forbidden energy band gap.',
    keyPoints: [
      'Valence and conduction bands separated by E_g ≈ 0.7–1.4 eV',
      'Silicon (Si) and Germanium (Ge) form tetravalent covalent lattices',
    ],
    linked3DMode: 'equilibrium',
  },
  {
    id: 'types',
    index: '02',
    title: 'Types of Semiconductor: N-Type & P-Type',
    summary:
      'Extrinsic semiconductors engineered by adding pentavalent donor or trivalent acceptor impurity atoms to tailor majority charge carriers.',
    keyPoints: [
      'N-Type: Group V donors (P, As, Sb) supply free majority electrons (e⁻)',
      'P-Type: Group III acceptors (B, Ga, In) create mobile majority holes (h⁺)',
    ],
    linked3DMode: 'heterojunction',
  },
  {
    id: 'diode',
    index: '03',
    title: 'What is a Diode (P–N Junction)?',
    summary:
      'A two-terminal junction formed by joining P-type and N-type semiconductors, creating a depletion barrier that enables one-way current flow.',
    keyPoints: [
      'Carrier diffusion forms a fixed space-charge depletion layer and built-in V₀',
      'Forward Bias lowers barrier height; Reverse Bias widens barrier and blocks',
    ],
    linked3DMode: 'forward',
  },
];

const LATTICE_CARDS: Array<{
  id: LatticeDopingMode;
  index: string;
  title: string;
  subtitle: string;
  detail: string;
  spec: string;
}> = [
  {
    id: 'intrinsic',
    index: '01',
    title: 'Intrinsic Semiconductor (Pure Si)',
    subtitle: '4 Valence Electrons · 4 Complete Shared Bonds',
    detail:
      'Each Silicon atom shares 1 electron with each of 4 neighbors, forming 4 covalent electron-pair bonds with no leftover carriers.',
    spec: '4/4 Covalent Bonds · 0 Extra Electrons · 0 Extra Holes',
  },
  {
    id: 'n-type',
    index: '02',
    title: 'Extrinsic N-Type (Donor P⁺⁵)',
    subtitle: '5 Valence Electrons · 4 Shared + 1 Extra Free Electron',
    detail:
      '4 electrons join covalent sharing with neighboring Silicon atoms, leaving 1 extra unbound electron free for conduction.',
    spec: '4/4 Covalent Bonds · +1 Extra Electron · 0 Extra Holes',
  },
  {
    id: 'p-type',
    index: '03',
    title: 'Extrinsic P-Type (Acceptor B⁺³)',
    subtitle: '3 Valence Electrons · 3 Shared + 1 Missing Bond (Hole)',
    detail:
      '3 electrons form complete shared bonds while the 4th covalent bond lacks an electron, creating 1 extra positive hole.',
    spec: '3/4 Covalent Bonds · 0 Extra Electrons · +1 Extra Hole',
  },
];

const BATTERY_BIAS_CARDS: Array<{
  id: BatteryBiasMode;
  index: string;
  title: string;
  wiring: string;
  effect: string;
  metrics: string;
}> = [
  {
    id: 'forward',
    index: '01',
    title: 'Forward Bias Condition',
    wiring: 'Battery (+) → P-Type Anode · Battery (−) → N-Type Cathode',
    effect:
      'External battery pushes holes and electrons toward the junction, shrinking the depletion layer so strong current flows through the circuit.',
    metrics: 'Narrow depletion layer · Strong current flows',
  },
  {
    id: 'reverse',
    index: '02',
    title: 'Reverse Bias Condition',
    wiring: 'Battery (−) → P-Type Anode · Battery (+) → N-Type Cathode',
    effect:
      'Battery pulls holes and electrons away from the junction, widening the depletion layer and blocking majority current flow.',
    metrics: 'Wide depletion layer · Majority current blocked',
  },
  {
    id: 'open',
    index: '03',
    title: 'Open Circuit (No Battery Applied)',
    wiring: 'Knife Switch Open · External Circuit Disconnected',
    effect:
      'Without external battery pressure, charge diffusion and internal drift remain balanced across the steady depletion region.',
    metrics: 'Balanced depletion layer · Zero external current',
  },
];

const FERMI_CARDS: Array<{
  id: FermiMode;
  index: string;
  title: string;
  positionRule: string;
  positionLabel: string;
}> = [
  {
    id: 'intrinsic',
    index: '01',
    title: 'Intrinsic Semiconductor',
    positionRule:
      'The Fermi level rests exactly in the middle of the forbidden energy gap because electron and hole populations are balanced.',
    positionLabel: 'Level Position: Exact center between Valence & Conduction bands',
  },
  {
    id: 'n-type',
    index: '02',
    title: 'Extrinsic N-Type Semiconductor',
    positionRule:
      'Added donor atoms supply extra electrons near the conduction band, shifting the Fermi level upward closer to the Conduction Band.',
    positionLabel: 'Level Position: Shifted upward near Conduction Band',
  },
  {
    id: 'p-type',
    index: '03',
    title: 'Extrinsic P-Type Semiconductor',
    positionRule:
      'Added acceptor atoms create extra holes near the valence band, shifting the Fermi level downward closer to the Valence Band.',
    positionLabel: 'Level Position: Shifted downward near Valence Band',
  },
];

export default function App() {
  const [activeSlide, setActiveSlide] = useState<SlideNumber>(1);
  const [simMode, setSimMode] = useState<PhysicsSimulationMode>('equilibrium');
  const [selectedTopic, setSelectedTopic] =
    useState<CoveredTopicId>('semiconductor');
  const [latticeMode, setLatticeMode] =
    useState<LatticeDopingMode>('intrinsic');
  const [batteryBias, setBatteryBias] = useState<BatteryBiasMode>('forward');
  const [batteryVoltage, setBatteryVoltage] = useState<number>(1.2);
  const [fermiMode, setFermiMode] = useState<FermiMode>('intrinsic');
  const [fermiTemp, setFermiTemp] = useState<number>(300);
  const [fermiDoping, setFermiDoping] = useState<number>(0.7);
  const [junctionState, setJunctionState] = useState<JunctionBuilderState>({
    hasP: false,
    hasN: false,
    joined: false,
    focus: 'all',
  });
  const [viForwardText, setViForwardText] = useState<string>('');
  const [viReverseText, setViReverseText] = useState<string>('');
  const [plottedForwardPoints, setPlottedForwardPoints] = useState<
    ViDataPoint[]
  >([]);
  const [plottedReversePoints, setPlottedReversePoints] = useState<
    ViDataPoint[]
  >([]);
  const [viHasGenerated, setViHasGenerated] = useState<boolean>(false);
  const [viGenerationCount, setViGenerationCount] = useState<number>(0);
  const [viInputError, setViInputError] = useState<string>('');
  const [heteroState, setHeteroState] = useState<HeterojunctionLabState>({
    hasN: false,
    hasP: false,
    joined: false,
  });
  const [selectedHeteroType, setSelectedHeteroType] =
    useState<HeterojunctionTypeId>('straddling');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restrictions in embedded iframes
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        setActiveSlide((prev) =>
          prev < 10 ? ((prev + 1) as SlideNumber) : 10
        );
      } else if (e.key === 'ArrowLeft') {
        setActiveSlide((prev) => (prev > 1 ? ((prev - 1) as SlideNumber) : 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleInspectTopicIn3D = (mode: PhysicsSimulationMode) => {
    setSimMode(mode);
    setActiveSlide(1);
  };

  const generateViGraphs = (fwdRaw: string, revRaw: string) => {
    const fwdPts = parseViTableText(fwdRaw);
    const revPts = parseViTableText(revRaw);

    if (fwdPts.length === 0 && revPts.length === 0) {
      setViHasGenerated(false);
      setPlottedForwardPoints([]);
      setPlottedReversePoints([]);
      setViInputError(
        'Enter or paste Voltage & Current pairs in Forward and/or Reverse box first.'
      );
      return;
    }

    setViInputError('');
    setPlottedForwardPoints(fwdPts);
    setPlottedReversePoints(revPts);
    setViHasGenerated(true);
    setViGenerationCount((c) => c + 1);
  };

  const handleViFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    generateViGraphs(viForwardText, viReverseText);
  };

  const goPrev = () => {
    setActiveSlide((prev) => (prev > 1 ? ((prev - 1) as SlideNumber) : 1));
  };

  const goNext = () => {
    setActiveSlide((prev) => (prev < 10 ? ((prev + 1) as SlideNumber) : 10));
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0B101B] text-[#F1F5F9]">
      {/* Top Bar Contract: 3 zones (Brand wordmark — Nav links — 1 Primary Action) */}
      <header className="flex shrink-0 items-center justify-between gap-6 border-b border-slate-800/90 px-5 py-2.5 lg:px-8">
        <a
          href="#slide-1"
          onClick={(e) => {
            e.preventDefault();
            setActiveSlide(1);
          }}
          className="font-display text-base lg:text-lg font-semibold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
        >
          Semiconductor Physics
        </a>

        <nav
          className="flex items-center gap-4 lg:gap-6 overflow-x-auto text-xs lg:text-sm font-medium"
          aria-label="Presentation slides"
        >
          {SLIDE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSlide(tab.id)}
              className={`whitespace-nowrap shrink-0 border-b-2 pb-1 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                activeSlide === tab.id
                  ? 'border-sky-400 text-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Present
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Presentation Stage (strictly bounded, zero scrolling) */}
      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col overflow-hidden px-5 py-4 lg:px-8 lg:py-5">
        {activeSlide === 1 && (
          <section
            id="slide-1"
            aria-label="Slide 1: Introduction"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Introduction & Presenter Metadata */}
            <div className="flex min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#111827] p-5 md:col-span-5 lg:p-7">
              <div className="min-h-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 01 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Semiconductor Physics</span>
                </div>

                <h1
                  className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-50 lg:text-4xl xl:text-[2.75rem]"
                  style={{ textWrap: 'balance' }}
                >
                  Introduction
                </h1>

                <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-300">
                  Exploring charge carrier transport, depletion potential
                  barriers, and band-gap engineering across homojunction and
                  heterojunction crystal interfaces.
                </p>

                <dl className="mt-5 divide-y divide-slate-800 border-y border-slate-800">
                  <div className="py-3">
                    <dt className="text-[11px] font-medium text-slate-400">
                      Subject
                    </dt>
                    <dd className="mt-0.5 font-display text-base lg:text-lg font-semibold text-slate-100">
                      Semiconductor Physics
                    </dd>
                  </div>

                  <div className="py-3">
                    <dt className="text-[11px] font-medium text-slate-400">
                      Topic
                    </dt>
                    <dd className="mt-0.5 font-display text-base lg:text-lg font-semibold text-sky-300">
                      P–N Junction and Heterojunction Semiconductor
                    </dd>
                  </div>

                  <div className="py-3">
                    <dt className="text-[11px] font-medium text-slate-400">
                      Presented by
                    </dt>
                    <dd className="mt-0.5 text-sm lg:text-base font-medium text-slate-100">
                      Varun Jangra, Ankit, Sahil
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-2 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  Next: Topics to Cover
                  <ArrowRight className="h-4 w-4" />
                </button>

                <span className="font-mono text-[11px] text-slate-400">
                  Drag 3D crystal to orbit · Scroll to zoom
                </span>
              </div>
            </div>

            {/* Right Column: Live 3D Semiconductor Physics Animation */}
            <div className="h-full min-h-0 md:col-span-7">
              <SemiconductorScene3D mode={simMode} onModeChange={setSimMode} />
            </div>
          </section>
        )}

        {activeSlide === 2 && (
          <section
            id="slide-2"
            aria-label="Slide 2: Topics to be Covered"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            <div className="flex min-h-0 flex-col justify-between md:col-span-6">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 02 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Presentation Outline</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Topics to be Covered
                </h1>
                <p className="mt-1 max-w-xl text-xs lg:text-sm text-slate-300">
                  Foundational concepts from intrinsic crystal lattices to P–N
                  junction diodes.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                {TOPICS_TO_COVER.map((item) => {
                  const isSelected = selectedTopic === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedTopic(item.id)}
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        isSelected
                          ? 'border-sky-500/70 bg-[#131E33]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                        <span className="mr-2 font-mono text-xs lg:text-sm text-sky-400 tabular-nums">
                          {item.index}.
                        </span>
                        {item.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                        {item.summary}
                      </p>
                      <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-slate-400">
                        {item.keyPoints.map((pt) => (
                          <li key={pt} className="flex items-start gap-2 truncate">
                            <span
                              className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-500"
                              aria-hidden="true"
                            />
                            <span className="truncate">{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Introduction
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const active = TOPICS_TO_COVER.find(
                        (t) => t.id === selectedTopic
                      );
                      handleInspectTopicIn3D(
                        active?.linked3DMode ?? 'equilibrium'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                  >
                    <Box className="h-3.5 w-3.5" />
                    View on Slide 1
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-sky-300"
                  >
                    Next: 3D Lattice
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="h-full min-h-0 md:col-span-6">
              <TopicPhysicsDiagram topic={selectedTopic} />
            </div>
          </section>
        )}

        {activeSlide === 3 && (
          <section
            id="slide-3"
            aria-label="Slide 3: Intrinsic and Extrinsic 3D Electron Structure"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Intrinsic vs Extrinsic (N-Type & P-Type) Selector & Breakdown */}
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 03 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>3D Atomic &amp; Electron Structure</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Intrinsic &amp; Extrinsic Structure
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  Compare pure Silicon covalent bonding against N-Type donor and
                  P-Type acceptor electron structures in 3D.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                {LATTICE_CARDS.map((card) => {
                  const selected = latticeMode === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setLatticeMode(card.id)}
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        selected
                          ? 'border-sky-500/70 bg-[#131E33]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                          <span className="mr-2 font-mono text-xs text-sky-400 tabular-nums">
                            {card.index}.
                          </span>
                          {card.title}
                        </h2>
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-sky-300/90">
                        {card.subtitle}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                        {card.detail}
                      </p>
                      <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                        {card.spec}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Battery Bias 3D
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Live 3D Lattice & Electron Orbital Scene */}
            <div className="h-full min-h-0 md:col-span-7">
              <LatticeScene3D
                mode={latticeMode}
                onModeChange={setLatticeMode}
              />
            </div>
          </section>
        )}

        {activeSlide === 4 && (
          <section
            id="slide-4"
            aria-label="Slide 4: P-N Junction with Battery in Forward and Reverse Bias"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Battery Polarity & Bias Physics */}
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 04 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>3D External Bias Circuit</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  P–N Junction with Battery
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  Observe how reversing external battery polarity alters the
                  depletion barrier and circuit current in 3D.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                {BATTERY_BIAS_CARDS.map((card) => {
                  const selected = batteryBias === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setBatteryBias(card.id)}
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        selected
                          ? 'border-sky-500/70 bg-[#131E33]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                        <span className="mr-2 font-mono text-xs text-sky-400 tabular-nums">
                          {card.index}.
                        </span>
                        {card.title}
                      </h2>
                      <div className="mt-0.5 font-mono text-[11px] text-amber-300/90">
                        {card.wiring}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                        {card.effect}
                      </p>
                      <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                        {card.metrics}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Fermi Level
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Live 3D P-N Diode + Battery Circuit */}
            <div className="h-full min-h-0 md:col-span-7">
              <PnBatteryScene3D
                mode={batteryBias}
                onModeChange={setBatteryBias}
                voltage={batteryVoltage}
                onVoltageChange={setBatteryVoltage}
              />
            </div>
          </section>
        )}

        {activeSlide === 5 && (
          <section
            id="slide-5"
            aria-label="Slide 5: Fermi Level Animation of Intrinsic and Extrinsic Semiconductors"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Fermi Level Theory & Mode Selector */}
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 05 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Energy Band &amp; Occupancy Physics</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Fermi Level Animation
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  The Fermi level marks the energy threshold where electrons
                  have an equal 50% chance of occupying a state.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                {FERMI_CARDS.map((card) => {
                  const selected = fermiMode === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setFermiMode(card.id)}
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        selected
                          ? 'border-emerald-400/70 bg-[#11222B]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                        <span className="mr-2 font-mono text-xs text-emerald-400 tabular-nums">
                          {card.index}.
                        </span>
                        {card.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                        {card.positionRule}
                      </p>
                      <div className="mt-1.5 text-[11px] font-medium text-emerald-300">
                        {card.positionLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Join P–N Lab
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Live 60fps Animated Fermi Level & Fermi-Dirac Stage */}
            <div className="h-full min-h-0 md:col-span-7">
              <FermiLevelAnimation
                mode={fermiMode}
                onModeChange={setFermiMode}
                temperature={fermiTemp}
                onTemperatureChange={setFermiTemp}
                dopingLevel={fermiDoping}
                onDopingChange={setFermiDoping}
              />
            </div>
          </section>
        )}

        {activeSlide === 6 && (
          <section
            id="slide-6"
            aria-label="Slide 6: Interactive P-N Junction Formation Lab"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Step Buttons (P, N, Join) & Junction Physics Breakdown */}
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 06 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Interactive 3D Junction Formation</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Build a P–N Junction
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  Place P-Type and N-Type crystals onto the blank stage, then
                  join them to see carrier movement, depletion, and currents.
                </p>

                {/* Direct Action Buttons: P, N, Join, Reset */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setJunctionState((s) => ({ ...s, hasP: true }))
                    }
                    disabled={junctionState.hasP}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      junctionState.hasP
                        ? 'border border-amber-400/50 bg-amber-400/20 text-amber-200'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    {junctionState.hasP ? 'P-Type Placed' : 'P (Add P-Type)'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setJunctionState((s) => ({ ...s, hasN: true }))
                    }
                    disabled={junctionState.hasN}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                      junctionState.hasN
                        ? 'border border-sky-400/50 bg-sky-400/20 text-sky-200'
                        : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                    }`}
                  >
                    {junctionState.hasN ? 'N-Type Placed' : 'N (Add N-Type)'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setJunctionState((s) => ({ ...s, joined: true }))
                    }
                    disabled={
                      !junctionState.hasP ||
                      !junctionState.hasN ||
                      junctionState.joined
                    }
                    className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                      junctionState.joined
                        ? 'border border-emerald-400/50 bg-emerald-400/20 text-emerald-200'
                        : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500'
                    }`}
                  >
                    {junctionState.joined ? 'Joined' : 'Join P–N'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setJunctionState({
                        hasP: false,
                        hasN: false,
                        joined: false,
                        focus: 'all',
                      })
                    }
                    className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                  >
                    Reset Blank
                  </button>
                </div>
              </div>

              {/* 3 Interactive Physics Process Cards */}
              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2">
                {(
                  [
                    {
                      id: 'diffusion',
                      index: '01',
                      title: 'Diffusion Current (Concentration Flow)',
                      body: 'Holes (h⁺) diffuse from P → N and electrons (e⁻) diffuse from N → P across the junction, recombining at the boundary.',
                      tag: 'Holes P → N · Electrons N → P',
                    },
                    {
                      id: 'depletion',
                      index: '02',
                      title: 'Depletion Region & Electric Field',
                      body: 'Recombination uncovers fixed negative (−) ions on P-side and positive (+) ions on N-side, forming a depletion layer and an N → P electric field.',
                      tag: 'Uncovered Ions · Built-in E-Field (N → P)',
                    },
                    {
                      id: 'drift',
                      index: '03',
                      title: 'Drift Current (Electric Field Flow)',
                      body: 'The built-in electric field sweeps minority electrons (P → N) and minority holes (N → P) across the junction until drift balances diffusion.',
                      tag: 'Opposes Diffusion · Equilibrium Achieved',
                    },
                  ] as Array<{
                    id: JunctionFocusProcess;
                    index: string;
                    title: string;
                    body: string;
                    tag: string;
                  }>
                ).map((item) => {
                  const active =
                    junctionState.joined && junctionState.focus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!junctionState.joined}
                      onClick={() =>
                        setJunctionState((s) => ({
                          ...s,
                          focus: s.focus === item.id ? 'all' : item.id,
                        }))
                      }
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2 text-left transition-colors ${
                        active
                          ? 'border-sky-500/70 bg-[#131E33]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700 disabled:opacity-75'
                      }`}
                    >
                      <h2 className="font-display text-sm font-semibold text-slate-50">
                        <span className="mr-2 font-mono text-xs text-sky-400 tabular-nums">
                          {item.index}.
                        </span>
                        {item.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-300">
                        {item.body}
                      </p>
                      <div className="mt-1 text-[11px] font-medium text-emerald-300">
                        {item.tag}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: V–I Graph Lab
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Live 3D Blank-to-Joined Junction Builder */}
            <div className="h-full min-h-0 md:col-span-7">
              <JunctionBuilderScene3D
                builderState={junctionState}
                onAddP={() => setJunctionState((s) => ({ ...s, hasP: true }))}
                onAddN={() => setJunctionState((s) => ({ ...s, hasN: true }))}
                onJoin={() =>
                  setJunctionState((s) => ({ ...s, joined: true }))
                }
                onReset={() =>
                  setJunctionState({
                    hasP: false,
                    hasN: false,
                    joined: false,
                    focus: 'all',
                  })
                }
                onFocusChange={(focus) =>
                  setJunctionState((s) => ({ ...s, focus }))
                }
              />
            </div>
          </section>
        )}

        {activeSlide === 7 && (
          <section
            id="slide-7"
            aria-label="Slide 7: Forward and Reverse V-I Graph Plotter"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            {/* Left Column: Empty-by-default Forward & Reverse Input Boxes + Suggested Presets */}
            <div className="flex min-h-0 flex-col justify-between gap-2 md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 07 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>V–I Characteristic Graph Plotter</span>
                </div>

                <h1
                  className="mt-0.5 font-display text-xl font-bold tracking-tight text-slate-50 lg:text-2xl"
                  style={{ textWrap: 'balance' }}
                >
                  Forward &amp; Reverse V–I Graphs
                </h1>
                <p className="mt-0.5 text-xs text-slate-300">
                  Both boxes start empty. Paste your own values or load the
                  suggested data, then click Generate Graph.
                </p>
              </div>

              <form
                onSubmit={handleViFormSubmit}
                className="flex min-h-0 flex-1 flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-[#111827] p-3"
              >
                {/* Forward Bias Input Box */}
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex shrink-0 items-center justify-between gap-2 text-[11px]">
                    <label
                      htmlFor="vi-forward-input"
                      className="font-mono font-medium text-sky-300"
                    >
                      Forward Bias: Voltage (V)&nbsp;&nbsp;Current (mA)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setViForwardText(SUGGESTED_FORWARD_TEXT);
                        setViInputError('');
                      }}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-200 transition-colors hover:border-sky-500/60 hover:text-sky-300"
                    >
                      Load Suggested
                    </button>
                  </div>
                  <textarea
                    id="vi-forward-input"
                    value={viForwardText}
                    onChange={(e) => setViForwardText(e.target.value)}
                    placeholder={`Voltage (V)    Current (mA)\n0.0            0\n0.7            5`}
                    className="mt-1 min-h-0 flex-1 resize-none rounded-lg border border-slate-700 bg-[#0B1220] px-2.5 py-1.5 font-mono text-[11px] leading-snug text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* Reverse Bias Input Box */}
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex shrink-0 items-center justify-between gap-2 text-[11px]">
                    <label
                      htmlFor="vi-reverse-input"
                      className="font-mono font-medium text-amber-300"
                    >
                      Reverse Bias: Voltage (V)&nbsp;&nbsp;Current (µA)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setViReverseText(SUGGESTED_REVERSE_TEXT);
                        setViInputError('');
                      }}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-200 transition-colors hover:border-amber-500/60 hover:text-amber-300"
                    >
                      Load Suggested
                    </button>
                  </div>
                  <textarea
                    id="vi-reverse-input"
                    value={viReverseText}
                    onChange={(e) => setViReverseText(e.target.value)}
                    placeholder={`Voltage (V)    Current (µA)\n0              0\n-1             -1`}
                    className="mt-1 min-h-0 flex-1 resize-none rounded-lg border border-slate-700 bg-[#0B1220] px-2.5 py-1.5 font-mono text-[11px] leading-snug text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {viInputError && (
                  <p className="shrink-0 text-[11px] text-rose-400">
                    {viInputError}
                  </p>
                )}

                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setViForwardText(SUGGESTED_FORWARD_TEXT);
                        setViReverseText(SUGGESTED_REVERSE_TEXT);
                        setViInputError('');
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                    >
                      Fill Both Suggested
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViForwardText('');
                        setViReverseText('');
                        setPlottedForwardPoints([]);
                        setPlottedReversePoints([]);
                        setViHasGenerated(false);
                        setViInputError('');
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                    >
                      Clear All
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-sky-300"
                  >
                    Generate Graph
                  </button>
                </div>
              </form>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Heterojunction
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Empty Initially Until Generate Graph is Clicked */}
            <div className="h-full min-h-0 md:col-span-7">
              <ViCharacteristicLab
                hasGenerated={viHasGenerated}
                forwardPoints={plottedForwardPoints}
                reversePoints={plottedReversePoints}
                generationVersion={viGenerationCount}
              />
            </div>
          </section>
        )}

        {activeSlide === 8 && (
          <section
            id="slide-8"
            aria-label="Slide 8: Interactive Heterojunction Band Alignment"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 08 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Interactive Heterojunction Energy Bands</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  N–P Heterojunction Band Bending
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  Click N and P to place a wide-gap N-Type and narrow-gap P-Type
                  semiconductor, then click Join to watch their bands align.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setHeteroState((s) => ({ ...s, hasN: true }))}
                  className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors ${
                    heteroState.hasN
                      ? 'border-sky-500/70 bg-[#131E33]'
                      : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                  }`}
                >
                  <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                    <span className="mr-2 font-mono text-xs text-sky-400 tabular-nums">
                      01.
                    </span>
                    N-Type Semiconductor (Larger Band Gap)
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                    Wide-bandgap N-type material (e.g. n-AlGaAs, 2.00 eV) has a
                    wider separation between Conduction and Valence bands.
                  </p>
                  <div className="mt-1 font-mono text-[11px] text-sky-300">
                    Eg(N) &gt; Eg(P) · Majority Electrons (e⁻)
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setHeteroState((s) => ({ ...s, hasP: true }))}
                  className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors ${
                    heteroState.hasP
                      ? 'border-amber-500/70 bg-[#1F1910]'
                      : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                  }`}
                >
                  <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                    <span className="mr-2 font-mono text-xs text-amber-400 tabular-nums">
                      02.
                    </span>
                    P-Type Semiconductor (Smaller Band Gap)
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                    Narrow-bandgap P-type material (e.g. p-GaAs, 1.42 eV) sits
                    with a smaller forbidden energy gap and majority holes.
                  </p>
                  <div className="mt-1 font-mono text-[11px] text-amber-300">
                    Eg(P) &lt; Eg(N) · Majority Holes (h⁺)
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!heteroState.hasN || !heteroState.hasP}
                  onClick={() =>
                    setHeteroState((s) => ({ ...s, joined: true }))
                  }
                  className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2.5 text-left transition-colors ${
                    heteroState.joined
                      ? 'border-emerald-400/70 bg-[#102422]'
                      : 'border-slate-800 bg-[#111827] hover:border-slate-700 disabled:opacity-75'
                  }`}
                >
                  <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                    <span className="mr-2 font-mono text-xs text-emerald-400 tabular-nums">
                      03.
                    </span>
                    Join: N Bands Move UP · P Bands Move DOWN
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                    When joined, Fermi levels align horizontally across the
                    junction—N-type bands bend upward while P-type bands bend
                    downward.
                  </p>
                  <div className="mt-1 font-mono text-[11px] text-emerald-300">
                    ↑ N-Type UP · ↓ P-Type DOWN · ΔEc &amp; ΔEv Offsets
                  </div>
                </button>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Heterojunction Types
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="h-full min-h-0 md:col-span-7">
              <HeterojunctionLab
                state={heteroState}
                onAddN={() => setHeteroState((s) => ({ ...s, hasN: true }))}
                onAddP={() => setHeteroState((s) => ({ ...s, hasP: true }))}
                onJoin={() => setHeteroState((s) => ({ ...s, joined: true }))}
                onReset={() =>
                  setHeteroState({ hasN: false, hasP: false, joined: false })
                }
              />
            </div>
          </section>
        )}

        {activeSlide === 9 && (
          <section
            id="slide-9"
            aria-label="Slide 9: Types of Heterojunction and Applications"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            <div className="flex min-h-0 flex-col justify-between md:col-span-5">
              <div className="shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 09 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Classification, Applications &amp; Examples</span>
                </div>

                <h1
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-50 lg:text-3xl"
                  style={{ textWrap: 'balance' }}
                >
                  Types of Heterojunction
                </h1>
                <p className="mt-1 text-xs lg:text-sm text-slate-300">
                  Three band-alignment classes govern carrier confinement,
                  separation, and tunneling across modern semiconductor devices.
                </p>
              </div>

              <div className="my-3 grid min-h-0 flex-1 grid-rows-3 gap-2.5">
                {(
                  [
                    {
                      id: 'straddling',
                      index: '01',
                      title: 'Type I: Straddling Gap',
                      detail:
                        'The narrower bandgap lies completely inside the wider bandgap. Electrons and holes both confine in the narrow-gap layer.',
                      examples: 'Examples: GaAs / AlGaAs · InGaN / GaN (LEDs, Lasers)',
                    },
                    {
                      id: 'staggered',
                      index: '02',
                      title: 'Type II: Staggered Gap',
                      detail:
                        'Both conduction and valence band edges step in the same direction, separating electrons and holes into opposite sides.',
                      examples: 'Examples: InP / GaAsSb · CdTe / CdSe (Solar Cells)',
                    },
                    {
                      id: 'broken',
                      index: '03',
                      title: 'Type III: Broken Gap',
                      detail:
                        'The conduction band of one material drops below the valence band of the other, enabling direct band-to-band tunneling.',
                      examples: 'Examples: InAs / GaSb (Tunnel FETs, IR Sensors)',
                    },
                  ] as Array<{
                    id: HeterojunctionTypeId;
                    index: string;
                    title: string;
                    detail: string;
                    examples: string;
                  }>
                ).map((item) => {
                  const active = selectedHeteroType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedHeteroType(item.id)}
                      className={`flex min-h-0 flex-col justify-center rounded-xl border px-4 py-2 text-left transition-colors ${
                        active
                          ? 'border-sky-500/70 bg-[#131E33]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <h2 className="font-display text-sm lg:text-base font-semibold text-slate-50">
                        <span className="mr-2 font-mono text-xs text-sky-400 tabular-nums">
                          {item.index}.
                        </span>
                        {item.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-300">
                        {item.detail}
                      </p>
                      <div className="mt-1 font-mono text-[11px] text-sky-300">
                        {item.examples}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-1.5 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Next: Thank You
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="h-full min-h-0 md:col-span-7">
              <HeterojunctionTypesStage
                selectedType={selectedHeteroType}
                onSelectType={setSelectedHeteroType}
              />
            </div>
          </section>
        )}

        {activeSlide === 10 && (
          <section
            id="slide-10"
            aria-label="Slide 10: Thank You"
            className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-5 md:grid-cols-12"
          >
            <div className="flex min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#111827] p-6 md:col-span-5 lg:p-8">
              <div className="min-h-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Slide 10 / 10</span>
                  <span aria-hidden="true">·</span>
                  <span>Semiconductor Physics</span>
                </div>

                <h1
                  className="mt-4 font-display text-4xl font-bold tracking-tight text-slate-50 lg:text-5xl"
                  style={{ textWrap: 'balance' }}
                >
                  Thank You
                </h1>

                <p className="mt-2.5 font-display text-lg font-semibold text-sky-300 lg:text-xl">
                  From Varun Jangra, Ankit, and Sahil
                </p>

                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Thank you for exploring P–N Junction and Heterojunction
                  Semiconductor physics across atomic lattices, Fermi levels,
                  V–I characteristics, and band-gap engineering.
                </p>

                <dl className="mt-5 divide-y divide-slate-800 border-y border-slate-800 text-xs lg:text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Subject</dt>
                    <dd className="font-medium text-slate-100">
                      Semiconductor Physics
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Topic</dt>
                    <dd className="font-medium text-sky-300">
                      P–N &amp; Heterojunction Semiconductor
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Presenters</dt>
                    <dd className="font-medium text-slate-100">
                      Varun Jangra · Ankit · Sahil
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex shrink-0 items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs lg:text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide(1)}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-400 px-4 py-2 text-xs lg:text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  Restart Presentation
                </button>
              </div>
            </div>

            <div className="h-full min-h-0 md:col-span-7">
              <SemiconductorScene3D mode={simMode} onModeChange={setSimMode} />
            </div>
          </section>
        )}
      </main>

      {/* Clean Minimal Footer with Slide Navigation */}
      <footer className="shrink-0 border-t border-slate-800/80 px-5 py-2.5 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            Varun Jangra · Ankit · Sahil — Semiconductor Physics Presentation
          </div>

          <div className="flex items-center gap-3 font-mono tabular-nums">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeSlide === 1}
              className="rounded px-2 py-0.5 transition-colors hover:text-slate-100 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-slate-200">
              Slide {String(activeSlide).padStart(2, '0')} / 10
            </span>
            <button
              type="button"
              onClick={goNext}
              disabled={activeSlide === 10}
              className="rounded px-2 py-0.5 transition-colors hover:text-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
