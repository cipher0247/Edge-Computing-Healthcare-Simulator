import { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import type { ArdsState, ArdsStatus } from '../types/simulator';
import {
  ARDS_MEDIAN_WINDOW,
  ARDS_PERFUSION_THRESHOLD,
} from '../simulators/edgeMath';
import { ChartCanvas } from './ChartCanvas';
import { StatusBadge, type StatusTone } from './StatusBadge';

interface CaseStudyArdsProps {
  state: ArdsState;
  onToggle: () => void;
  onReset: () => void;
}

function getArdsBadgeTone(status: ArdsStatus): StatusTone {
  switch (status) {
    case 'SEVERE_RANGE':
      return 'red';
    case 'MODERATE_RANGE':
      return 'orange';
    case 'MILD_RANGE':
      return 'amber';
    case 'NORMAL':
      return 'green';
    case 'WARMING_UP':
    case 'IDLE':
    default:
      return 'neutral';
  }
}

export function CaseStudyArds({
  state,
  onToggle,
  onReset,
}: CaseStudyArdsProps) {
  const labels = useMemo(
    () => state.history.map((pt) => pt.label),
    [state.history]
  );

  const spo2Datasets = useMemo(
    () => [
      {
        label: 'SpO2 (%)',
        data: state.history.map((pt) => pt.spo2),
        borderColor: '#38BDF8',
        backgroundColor: 'rgba(56, 189, 248, 0.10)',
        fill: true,
        tension: 0.2,
        pointRadius: state.history.map((pt) => (pt.poorSignal ? 5 : 2)),
        pointBackgroundColor: state.history.map((pt) =>
          pt.poorSignal ? '#EF4444' : '#38BDF8'
        ),
        pointBorderColor: state.history.map((pt) =>
          pt.poorSignal ? '#FCA5A5' : '#38BDF8'
        ),
      },
    ],
    [state.history]
  );

  const sfDatasets = useMemo(
    () => [
      {
        label: 'Smoothed S/F (30-pt Median)',
        data: state.history.map((pt) => pt.smoothedSF),
        borderColor: '#F59E0B',
        backgroundColor: 'rgba(245, 158, 11, 0.10)',
        fill: true,
        tension: 0.25,
        pointRadius: 2,
        spanGaps: true,
      },
    ],
    [state.history]
  );

  const spo2RefLines = useMemo(
    () => [
      {
        value: 97,
        color: '#38BDF8',
        label: 'S/F Active ≤ 97%',
        dash: [5, 4],
      },
    ],
    []
  );

  const sfRefLines = useMemo(
    () => [
      { value: 315, color: '#FBBF24', label: 'Mild ≤ 315', dash: [5, 4] },
      { value: 235, color: '#FB923C', label: 'Moderate ≤ 235', dash: [5, 4] },
      { value: 148, color: '#EF4444', label: 'Severe ≤ 148', dash: [6, 4] },
    ],
    []
  );

  const isSevere = state.status === 'SEVERE_RANGE';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            Case Study I · Virtual Pulse Oximeter
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-50 tracking-tight">
            Pulse Oximeter ARDS Detection
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            FiO2 fixed at 40% · Perfusion gate &lt; {ARDS_PERFUSION_THRESHOLD}% · 30-sample median S/F smoothing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge
            label={state.status}
            tone={getArdsBadgeTone(state.status)}
          />
          <button
            type="button"
            onClick={onToggle}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
              state.isRunning
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50 hover:bg-amber-500/30'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            {state.isRunning ? (
              <>
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                Stop
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Start
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-200 bg-[#0F1B2E] border border-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* ARDS Alert Banner (raised when smoothed S/F <= 315) */}
      {state.alertActive && state.smoothedSF !== null && (
        <div
          role="alert"
          className={`flex items-start gap-3 px-4 py-3.5 rounded-xl border ${
            isSevere
              ? 'bg-red-950/70 border-red-700/70 text-red-100'
              : 'bg-amber-950/65 border-amber-700/65 text-amber-100'
          }`}
        >
          {isSevere ? (
            <AlertOctagon
              className="w-5 h-5 text-red-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold">
              ARDS Threshold Alert — {state.status.replace('_', ' ')} (Smoothed S/F:{' '}
              <span className="font-mono tabular-nums">
                {state.smoothedSF.toFixed(1)}
              </span>{' '}
              ≤ 315)
            </p>
            <p className="text-xs opacity-90">
              {state.status === 'SEVERE_RANGE'
                ? 'Smoothed S/F ratio has fallen to 148 or below (Severe ARDS oxygenation range).'
                : state.status === 'MODERATE_RANGE'
                  ? 'Smoothed S/F ratio is between 148 and 235 (Moderate ARDS oxygenation range).'
                  : 'Smoothed S/F ratio is between 235 and 315 (Mild ARDS oxygenation range).'}
            </p>
          </div>
        </div>
      )}

      {/* Primary KPI Readout Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
          <p className="text-xs text-slate-400 font-medium">SpO2 Saturation</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-slate-50">
              {state.spo2.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">%</span>
          </div>
          <p className="mt-1 text-xs font-mono text-slate-400">
            {state.spo2 <= 97 ? 'S/F formula active' : 'Above 97% (standby)'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
          <p className="text-xs text-slate-400 font-medium">
            Smoothed S/F Ratio
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${
                state.status === 'SEVERE_RANGE'
                  ? 'text-red-400'
                  : state.status === 'MODERATE_RANGE'
                    ? 'text-orange-300'
                    : state.status === 'MILD_RANGE'
                      ? 'text-amber-300'
                      : 'text-slate-100'
              }`}
            >
              {state.smoothedSF !== null ? state.smoothedSF.toFixed(1) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-400">ratio</span>
          </div>
          <p className="mt-1 text-xs font-mono text-slate-400">
            Median of {state.validSfWindow.length}/{ARDS_MEDIAN_WINDOW} valid pts
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
          <p className="text-xs text-slate-400 font-medium">Perfusion Index</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${
                state.poorSignal ? 'text-red-400' : 'text-emerald-300'
              }`}
            >
              {state.perfusionIndex.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400">%</span>
          </div>
          <p
            className={`mt-1 text-xs font-mono ${
              state.poorSignal ? 'text-red-300 font-semibold' : 'text-slate-400'
            }`}
          >
            {state.poorSignal
              ? 'POOR_SIGNAL (excluded)'
              : `${state.poorSignalCount} excluded total`}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30">
          <p className="text-xs text-slate-400 font-medium">
            Inspired Oxygen (FiO2)
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-slate-100">
              {state.fio2}
            </span>
            <span className="text-xs font-mono text-slate-400">% fixed</span>
          </div>
          <p className="mt-1 text-xs font-mono text-slate-400">
            Elapsed: {state.tick}s
          </p>
        </div>
      </div>

      {/* Live Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Live SpO2 Waveform (%)
            </h2>
            <span className="text-xs font-mono text-slate-400">
              Red dots = POOR_SIGNAL
            </span>
          </div>
          <ChartCanvas
            labels={labels}
            datasets={spo2Datasets}
            yMin={45}
            yMax={102}
            yUnit="%"
            yLabel="SpO2 (%)"
            referenceLines={spo2RefLines}
            heightClass="h-60"
            emptyMessage="Press Start to stream simulated SpO2 readings."
          />
          <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800/80">
            <strong className="text-slate-200 font-medium">
              What the edge device is doing:
            </strong>{' '}
            Every second, the oximeter checks the Perfusion Index. Readings below {ARDS_PERFUSION_THRESHOLD}% are flagged as <span className="font-mono text-red-300">POOR_SIGNAL</span> (red markers) and discarded so motion or weak blood flow cannot corrupt the ARDS calculation.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Smoothed S/F Ratio (30-Sample Median)
            </h2>
            <span className="text-xs font-mono text-slate-400">
              S/F = SpO2 ÷ 40 × 100
            </span>
          </div>
          <ChartCanvas
            labels={labels}
            datasets={sfDatasets}
            yMin={110}
            yMax={330}
            yLabel="S/F Ratio"
            referenceLines={sfRefLines}
            heightClass="h-60"
            emptyMessage="Waiting for SpO2 ≤ 97% to compute smoothed S/F."
          />
          <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800/80">
            <strong className="text-slate-200 font-medium">
              What the edge device is doing:
            </strong>{' '}
            Once SpO2 drops to 97% or below, the device calculates S/F = SpO2 ÷ FiO2 × 100 and takes the median of the last 30 valid readings to filter out spikes before classifying Mild (&gt;235–315), Moderate (&gt;148–235), or Severe (≤148).
          </p>
        </div>
      </div>

      {/* Scrolling Event Log */}
      <div className="p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Live Edge Signal &amp; Classification Log
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Newest entries first · {state.logs.length} events
          </span>
        </div>
        <div
          aria-live="polite"
          className="h-48 overflow-y-auto rounded-lg bg-[#08101E] border border-slate-800/80 p-3 font-mono text-xs space-y-1.5"
        >
          {state.logs.map((entry) => {
            const rowColor =
              entry.type === 'POOR_SIGNAL'
                ? 'text-red-300 bg-red-950/35 border border-red-900/50'
                : entry.type === 'ALERT'
                  ? 'text-amber-200 bg-amber-950/35 border border-amber-800/50'
                  : entry.type === 'SYSTEM'
                    ? 'text-sky-300'
                    : 'text-slate-300';
            return (
              <div
                key={entry.id}
                className={`flex items-start gap-3 px-2.5 py-1.5 rounded ${rowColor}`}
              >
                <span className="text-slate-500 tabular-nums shrink-0">
                  [{entry.timeLabel}]
                </span>
                <span className="leading-relaxed">{entry.message}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
