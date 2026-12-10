import { useMemo } from 'react';
import {
  ArrowUpRight,
  Play,
  RotateCcw,
  Square,
  Users,
} from 'lucide-react';
import type {
  HeatCategory,
  HeatPatientState,
  HeatState,
  PatientId,
} from '../types/simulator';
import { PATIENT_PRESETS, clamp } from '../simulators/edgeMath';
import { ChartCanvas } from './ChartCanvas';
import { StatusBadge, type StatusTone } from './StatusBadge';

interface CaseStudyHeatProps {
  state: HeatState;
  onSelectPatient: (id: PatientId) => void;
  onTogglePatient: (id: PatientId) => void;
  onResetPatient: (id: PatientId) => void;
  onStartBoth: () => void;
  onStopBoth: () => void;
}

function getHeatTone(category: HeatCategory): StatusTone {
  switch (category) {
    case 'EXTREME_DANGER':
    case 'DANGER':
      return 'red';
    case 'EXTREME_CAUTION':
      return 'orange';
    case 'CAUTION':
      return 'amber';
    case 'NORMAL':
    default:
      return 'green';
  }
}

function getThermometerColor(category: HeatCategory): string {
  switch (category) {
    case 'EXTREME_DANGER':
      return '#DC2626';
    case 'DANGER':
      return '#EF4444';
    case 'EXTREME_CAUTION':
      return '#F97316';
    case 'CAUTION':
      return '#F59E0B';
    case 'NORMAL':
    default:
      return '#10B981';
  }
}

function HeatThermometer({ patient }: { patient: HeatPatientState }) {
  // Visual scale from 70°F to 135°F
  const minF = 70;
  const maxF = 135;
  const normalized = clamp((patient.heatIndexF - minF) / (maxF - minF), 0, 1);

  const trackTop = 20;
  const trackBottom = 212;
  const trackHeight = trackBottom - trackTop;
  const fillHeight = normalized * trackHeight;
  const fillY = trackBottom - fillHeight;
  const fillColor = getThermometerColor(patient.personalizedCategory);

  const zones = [
    { temp: 125, label: '125°F Ext. Danger', color: '#EF4444' },
    { temp: 103, label: '103°F Danger', color: '#F87171' },
    { temp: 90, label: '90°F Ext. Caution', color: '#FB923C' },
    { temp: 80, label: '80°F Caution', color: '#FBBF24' },
  ];

  const getY = (temp: number) =>
    trackBottom - clamp((temp - minF) / (maxF - minF), 0, 1) * trackHeight;

  return (
    <div className="flex items-center justify-center gap-5 py-2">
      <svg
        viewBox="0 0 185 268"
        className="w-48 h-64 shrink-0"
        role="img"
        aria-label={`Heat index thermometer reading ${patient.heatIndexF.toFixed(1)} degrees Fahrenheit`}
      >
        {/* Outer thermometer stem */}
        <rect
          x="32"
          y="14"
          width="24"
          height="208"
          rx="12"
          fill="#0A1426"
          stroke="#1E3250"
          strokeWidth="2"
        />
        {/* Filled column */}
        <rect
          x="37"
          y={fillY}
          width="14"
          height={Math.max(8, trackBottom - fillY + 14)}
          rx="7"
          fill={fillColor}
          className="transition-all duration-300"
        />
        {/* Bulb */}
        <circle
          cx="44"
          cy="236"
          r="21"
          fill="#0A1426"
          stroke="#1E3250"
          strokeWidth="2"
        />
        <circle
          cx="44"
          cy="236"
          r="15"
          fill={fillColor}
          className="transition-all duration-300"
        />
        {/* Highlight reflection on bulb */}
        <circle cx="38" cy="230" r="4" fill="rgba(255,255,255,0.28)" />

        {/* Threshold tick markers & labels */}
        {zones.map((z) => {
          const y = getY(z.temp);
          return (
            <g key={z.temp}>
              <line
                x1="58"
                y1={y}
                x2="70"
                y2={y}
                stroke={z.color}
                strokeWidth="1.5"
              />
              <text
                x="75"
                y={y + 4}
                fill={z.color}
                fontSize="10.5"
                fontFamily='"IBM Plex Mono", monospace'
              >
                {z.label}
              </text>
            </g>
          );
        })}

        {/* Current reading pointer on left */}
        <polygon
          points={`26,${fillY} 16,${fillY - 5} 16,${fillY + 5}`}
          fill={fillColor}
        />
      </svg>
    </div>
  );
}

export function CaseStudyHeat({
  state,
  onSelectPatient,
  onTogglePatient,
  onResetPatient,
  onStartBoth,
  onStopBoth,
}: CaseStudyHeatProps) {
  const activeId = state.selectedPatient;
  const active = state.patients[activeId];
  const p001 = state.patients.P001;
  const p002 = state.patients.P002;
  const bothRunning = p001.isRunning && p002.isRunning;
  const preset = PATIENT_PRESETS[activeId];

  const labels = useMemo(
    () => active.history.map((pt) => pt.label),
    [active.history]
  );

  const chartDatasets = useMemo(
    () => [
      {
        label: 'Heat Index (°F)',
        data: active.history.map((pt) => pt.heatIndexF),
        borderColor: '#F97316',
        backgroundColor: 'rgba(249, 115, 22, 0.12)',
        fill: true,
        tension: 0.25,
        borderWidth: 2.2,
        pointRadius: 2,
      },
      {
        label: 'Room Temp (°F)',
        data: active.history.map((pt) => pt.roomTempF),
        borderColor: '#38BDF8',
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.25,
        borderWidth: 1.8,
        borderDash: [4, 3],
        pointRadius: 1.5,
      },
    ],
    [active.history]
  );

  const heatRefLines = useMemo(
    () => [
      { value: 80, color: '#FBBF24', label: '80°F Caution', dash: [4, 4] },
      { value: 90, color: '#FB923C', label: '90°F Ext. Caution', dash: [4, 4] },
      { value: 103, color: '#F87171', label: '103°F Danger', dash: [5, 4] },
      { value: 125, color: '#EF4444', label: '125°F Ext. Danger', dash: [6, 4] },
    ],
    []
  );

  const wasEscalated =
    active.personalizedCategoryIndex > active.baseCategoryIndex;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="space-y-1">
          <p className="text-xs font-mono text-emerald-400">
            Case Study III · Virtual Body Composition Scale
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-50 tracking-tight">
            Personalized Heat Index Risk Monitor
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {preset.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Patient Preset Dropdown */}
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span className="sr-only">Select virtual patient</span>
            <select
              aria-label="Select virtual patient"
              value={activeId}
              onChange={(e) => onSelectPatient(e.target.value as PatientId)}
              className="h-10 px-3 rounded-lg bg-[#0F1B2E] border border-slate-700 text-sm font-medium text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <option value="P001">P001 — Baseline Adult (Default)</option>
              <option value="P002">P002 — Higher-Risk Profile</option>
            </select>
          </label>

          <StatusBadge
            label={active.personalizedCategory}
            tone={getHeatTone(active.personalizedCategory)}
          />

          <button
            type="button"
            onClick={() => onTogglePatient(activeId)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
              active.isRunning
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50 hover:bg-amber-500/30'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            {active.isRunning ? (
              <>
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                Stop {activeId}
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Start {activeId}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onResetPatient(activeId)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-200 bg-[#0F1B2E] border border-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={bothRunning ? onStopBoth : onStartBoth}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-sky-200 bg-sky-950/60 border border-sky-700/60 hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            {bothRunning ? 'Stop Both' : 'Run Both'}
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison Panel (automatically visible when both P001 and P002 are running) */}
      {bothRunning && (
        <section
          aria-label="Side-by-side virtual patient comparison"
          className="p-5 rounded-xl bg-[#0F1B2E] border border-sky-700/50 shadow-md shadow-slate-950/30 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Side-by-Side Live Comparison — P001 vs P002
              </h2>
              <p className="text-xs text-slate-400">
                Both virtual patients are streaming concurrently. Click either card to focus its full chart below.
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-300">
              2 virtual scales active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {([p001, p002] as HeatPatientState[]).map((pt) => {
              const isSelected = pt.patientId === activeId;
              const escalated =
                pt.personalizedCategoryIndex > pt.baseCategoryIndex;
              return (
                <button
                  key={pt.patientId}
                  type="button"
                  onClick={() => onSelectPatient(pt.patientId)}
                  className={`text-left p-4 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    isSelected
                      ? 'bg-[#132238] border-sky-500/60'
                      : 'bg-[#0A1426] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="text-sm font-semibold text-slate-100">
                        {PATIENT_PRESETS[pt.patientId].name}
                      </span>
                      <span className="block text-xs font-mono text-slate-400">
                        Base: {pt.baseCategory}
                        {escalated ? ' (+1 Personalized)' : ''}
                      </span>
                    </div>
                    <StatusBadge
                      label={pt.personalizedCategory}
                      tone={getHeatTone(pt.personalizedCategory)}
                      size="sm"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-3 font-mono tabular-nums text-xs">
                    <div>
                      <span className="block text-slate-400">Heat Index</span>
                      <span className="text-sm font-semibold text-orange-300">
                        {pt.heatIndexF.toFixed(1)}°F
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Wt Loss</span>
                      <span
                        className={`text-sm font-semibold ${
                          pt.weightLossPct >= 2 ? 'text-amber-300' : 'text-slate-100'
                        }`}
                      >
                        {pt.weightLossPct.toFixed(2)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Body Water</span>
                      <span
                        className={`text-sm font-semibold ${
                          pt.bodyWaterPct < 50 ? 'text-amber-300' : 'text-slate-100'
                        }`}
                      >
                        {pt.bodyWaterPct.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">BMI</span>
                      <span
                        className={`text-sm font-semibold ${
                          pt.bmi >= 30 ? 'text-amber-300' : 'text-slate-100'
                        }`}
                      >
                        {pt.bmi.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Workspace: Thermometer Gauge (Left) + Telemetry & Chart (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Thermometer Panel */}
        <div className="xl:col-span-4 p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                NWS Heat Index Gauge ({activeId})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Rothfusz apparent temperature
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <span className="text-2xl font-bold text-slate-50">
                {active.heatIndexF.toFixed(1)}
              </span>
              <span className="text-xs text-slate-400 ml-0.5">°F</span>
            </div>
          </div>

          <HeatThermometer patient={active} />

          {/* Personalization Rule Breakdown */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
            <div className="flex items-center justify-between font-mono">
              <span className="text-slate-400">Ambient Base Tier</span>
              <span className="text-slate-200">{active.baseCategory}</span>
            </div>
            <div className="flex items-center justify-between font-mono">
              <span className="text-slate-400">Personalized Tier</span>
              <span
                className={`font-semibold ${
                  wasEscalated ? 'text-amber-300' : 'text-slate-200'
                }`}
              >
                {active.personalizedCategory}
                {wasEscalated ? ' (+1)' : ''}
              </span>
            </div>
            {active.escalationReasons.length > 0 ? (
              <div className="pt-1.5 text-amber-200/90 space-y-1">
                <p className="flex items-center gap-1 font-medium text-amber-300">
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Personalization escalation active:
                </p>
                <p className="font-mono text-[11px] text-amber-200/85 leading-relaxed">
                  {active.escalationReasons.join(' · ')}
                </p>
              </div>
            ) : (
              <p className="pt-1 text-slate-400">
                No personal risk multipliers triggered yet (Wt loss &lt; 2%, Body water ≥ 50%, BMI &lt; 30).
              </p>
            )}
          </div>
        </div>

        {/* Telemetry KPIs + Live Heat Index Chart */}
        <div className="xl:col-span-8 flex flex-col gap-6">
          {/* 4-Metric Readout Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
              <p className="text-xs text-slate-400 font-medium">Weight Loss</p>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span
                  className={`text-2xl font-mono font-semibold tabular-nums ${
                    active.weightLossPct >= 2.0
                      ? 'text-amber-300'
                      : 'text-slate-50'
                  }`}
                >
                  {active.weightLossPct.toFixed(2)}
                </span>
                <span className="text-xs font-mono text-slate-400">%</span>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                {active.weightKg.toFixed(2)} kg{' '}
                {active.weightLossPct >= 2.0 ? '(≥ 2% flag)' : ''}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
              <p className="text-xs text-slate-400 font-medium">Body Water</p>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span
                  className={`text-2xl font-mono font-semibold tabular-nums ${
                    active.bodyWaterPct < 50.0
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {active.bodyWaterPct.toFixed(1)}
                </span>
                <span className="text-xs font-mono text-slate-400">%</span>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-400">
                {active.bodyWaterPct < 50.0 ? '< 50% threshold' : 'Normal ≥ 50%'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
              <p className="text-xs text-slate-400 font-medium">Patient BMI</p>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span
                  className={`text-2xl font-mono font-semibold tabular-nums ${
                    active.bmi >= 30.0 ? 'text-amber-300' : 'text-slate-50'
                  }`}
                >
                  {active.bmi.toFixed(1)}
                </span>
                <span className="text-xs font-mono text-slate-400">kg/m²</span>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-400">
                {active.bmi >= 30.0 ? '≥ 30 risk factor' : 'Standard < 30'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
              <p className="text-xs text-slate-400 font-medium">
                Room Temp &amp; RH
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-mono font-semibold tabular-nums text-sky-300">
                  {active.roomTempF.toFixed(1)}
                </span>
                <span className="text-xs font-mono text-slate-400">°F</span>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                Humidity: {active.humidityPct.toFixed(1)}% RH
              </p>
            </div>
          </div>

          {/* Live Chart.js Line Chart */}
          <div className="flex-1 p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 flex flex-col justify-between space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Heat Index vs. Room Temperature — {activeId}
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Elapsed: {active.tick}s
              </span>
            </div>

            <ChartCanvas
              labels={labels}
              datasets={chartDatasets}
              yMin={70}
              yMax={140}
              yUnit="°F"
              yLabel="Temperature (°F)"
              referenceLines={heatRefLines}
              heightClass="h-60"
              emptyMessage={`Press Start ${activeId} (or Run Both) to simulate rising room heat and fluid loss.`}
            />

            <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800/80">
              <strong className="text-slate-200 font-medium">
                What the edge device is doing:
              </strong>{' '}
              The smart scale combines ambient temperature and humidity using the NWS Rothfusz regression formula to estimate perceived heat index (°F). It then checks personal hydration and body metrics—raising the warning level by one tier whenever fluid weight loss reaches ≥2%, body water drops below 50%, or BMI is ≥30.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
