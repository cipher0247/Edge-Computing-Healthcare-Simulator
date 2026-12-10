import {
  Activity,
  ArrowRight,
  HeartPulse,
  Scale,
} from 'lucide-react';
import type {
  ArdsState,
  BpState,
  HeatState,
  NavView,
} from '../types/simulator';

interface HomeViewProps {
  onSelectCaseStudy: (view: NavView) => void;
  ards: ArdsState;
  bp: BpState;
  heat: HeatState;
}

export function HomeView({
  onSelectCaseStudy,
  ards,
  bp,
  heat,
}: HomeViewProps) {
  const heatRunningCount =
    (heat.patients.P001.isRunning ? 1 : 0) +
    (heat.patients.P002.isRunning ? 1 : 0);

  const cards: Array<{
    id: NavView;
    caseNumber: string;
    title: string;
    description: string;
    icon: typeof Activity;
    accentClass: string;
    statusText: string;
    isLive: boolean;
  }> = [
    {
      id: 'ards',
      caseNumber: 'Case Study I',
      title: 'Pulse Oximeter — ARDS Detection',
      description:
        'Filter poor-perfusion artifacts, compute S/F ratios at 40% FiO2, and smooth 30 readings to classify ARDS severity on-device.',
      icon: Activity,
      accentClass: 'text-sky-400 bg-sky-500/12 border-sky-500/25',
      statusText: ards.isRunning
        ? `Running · ${ards.status}`
        : 'Ready · 1 Hz virtual oximeter',
      isLive: ards.isRunning,
    },
    {
      id: 'bp',
      caseNumber: 'Case Study II',
      title: 'BP Monitor — Hypotension Prediction',
      description:
        'Extract rolling 10-minute MAP statistics and score 5-minute hypotension risk with a client-side logistic stand-in model.',
      icon: HeartPulse,
      accentClass: 'text-amber-400 bg-amber-500/12 border-amber-500/25',
      statusText: bp.isRunning
        ? `Running · ${bp.status}`
        : 'Ready · 1 min/sec virtual cuff',
      isLive: bp.isRunning,
    },
    {
      id: 'heat',
      caseNumber: 'Case Study III',
      title: 'Body Scale — Heat Index Risk',
      description:
        'Compute NWS Rothfusz heat index and personalize heat risk tiers using live hydration, weight-loss, and BMI thresholds.',
      icon: Scale,
      accentClass: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/25',
      statusText:
        heatRunningCount > 0
          ? `Running · ${heatRunningCount} patient${heatRunningCount > 1 ? 's' : ''} active`
          : 'Ready · 2 virtual patients (P001, P002)',
      isLive: heatRunningCount > 0,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      {/* Header Section */}
      <section className="space-y-3 pt-2">
        <p className="text-xs font-medium tracking-wide text-sky-400">
          AI Edge Computing Course · Interactive Laboratory
        </p>
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-50 [text-wrap:balance]">
          Edge Computing Healthcare Simulator
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
          Explore how medical edge devices process noisy physiological streams locally in real time. Select a virtual sensor below to run independent client-side simulations, inspect intermediate features, and observe clinical alert logic without cloud latency.
        </p>
      </section>

      {/* Three Large Clickable Case Study Cards */}
      <section aria-label="Case study simulations">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectCaseStudy(card.id)}
                className="group flex flex-col justify-between text-left p-6 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-lg shadow-slate-950/40 hover:border-sky-500/50 hover:bg-[#132238] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`inline-flex items-center justify-center w-12 h-12 rounded-xl border ${card.accentClass}`}
                    >
                      <Icon className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-mono text-slate-400">
                      {card.caseNumber}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold text-slate-50 group-hover:text-sky-200 transition-colors leading-snug">
                      {card.title}
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-mono truncate ${
                      card.isLive ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {card.statusText}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                    Open Lab
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Course Concept Overview (Whitespace & Hairline Divider, No Nested Card Boxes) */}
      <section className="pt-6 border-t border-slate-800/80">
        <h2 className="text-sm font-semibold text-slate-200 mb-5">
          Core Edge Computing Patterns Demonstrated
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-100">
              01. Signal Quality Gating &amp; Smoothing
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Edge oximeters reject motion-corrupted readings using perfusion index thresholds before feeding a 30-sample median filter to prevent false ARDS alarms.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-100">
              02. Rolling-Window Feature Inference
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Blood pressure monitors turn raw cuff readings into MAP trend slopes, spreads, and deltas so lightweight models can warn minutes before hypotension occurs.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-100">
              03. Personalized On-Device Rules
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Smart scales fuse ambient temperature and humidity with individual hydration, fluid loss, and BMI to escalate heat stress alerts tailored to each person.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
