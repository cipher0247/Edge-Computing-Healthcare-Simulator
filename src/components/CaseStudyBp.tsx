import { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import type { BpState, BpStatus } from '../types/simulator';
import {
  BP_HYPOTENSION_THRESHOLD,
  BP_RISK_THRESHOLD,
  BP_WINDOW_SIZE,
} from '../simulators/edgeMath';
import { ChartCanvas } from './ChartCanvas';
import { StatusBadge, type StatusTone } from './StatusBadge';

interface CaseStudyBpProps {
  state: BpState;
  onToggle: () => void;
  onReset: () => void;
}

function getBpBadgeTone(status: BpStatus): StatusTone {
  switch (status) {
    case 'HYPOTENSION_NOW':
      return 'red';
    case 'RISK_NEXT_5_MIN':
      return 'amber';
    case 'STABLE':
      return 'green';
    case 'IDLE':
    default:
      return 'neutral';
  }
}

export function CaseStudyBp({ state, onToggle, onReset }: CaseStudyBpProps) {
  const labels = useMemo(
    () => state.history.map((pt) => pt.label),
    [state.history]
  );

  const mapDatasets = useMemo(
    () => [
      {
        label: 'Mean Arterial Pressure (MAP)',
        data: state.history.map((pt) => pt.map),
        borderColor: '#38BDF8',
        backgroundColor: 'rgba(56, 189, 248, 0.12)',
        fill: true,
        tension: 0.25,
        borderWidth: 2.2,
        pointRadius: 2.5,
        pointBackgroundColor: state.history.map((pt) =>
          pt.map < BP_HYPOTENSION_THRESHOLD
            ? '#EF4444'
            : pt.status === 'RISK_NEXT_5_MIN'
              ? '#F59E0B'
              : '#38BDF8'
        ),
      },
    ],
    [state.history]
  );

  const mapRefLines = useMemo(
    () => [
      {
        value: BP_HYPOTENSION_THRESHOLD,
        color: '#EF4444',
        label: `Hypotension Threshold (${BP_HYPOTENSION_THRESHOLD} mmHg)`,
        dash: [6, 4],
      },
    ],
    []
  );

  const riskPct = Math.round(state.riskScore * 100);
  const thresholdPct = Math.round(BP_RISK_THRESHOLD * 100);

  // SVG semicircular arc calculation (radius 76, 180 deg)
  const radius = 76;
  const semiCircumference = Math.PI * radius;
  const dashOffset = semiCircumference * (1 - state.riskScore);
  const gaugeColor =
    state.status === 'HYPOTENSION_NOW'
      ? '#EF4444'
      : state.riskScore >= BP_RISK_THRESHOLD
        ? '#F59E0B'
        : '#10B981';

  const features = state.features;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="space-y-1">
          <p className="text-xs font-mono text-amber-400">
            Case Study II · Virtual Blood Pressure Monitor · {state.patientCode}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-50 tracking-tight">
            BP Monitor Hypotension Prediction
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            1 second = 1 simulated minute · Rolling {BP_WINDOW_SIZE}-reading MAP features · Reset draws a new random patient trajectory
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge
            label={state.status}
            tone={getBpBadgeTone(state.status)}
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

      {/* Alert Banner when RISK_NEXT_5_MIN or HYPOTENSION_NOW */}
      {(state.status === 'HYPOTENSION_NOW' ||
        state.status === 'RISK_NEXT_5_MIN') && (
        <div
          role="alert"
          className={`flex items-start gap-3 px-4 py-3.5 rounded-xl border ${
            state.status === 'HYPOTENSION_NOW'
              ? 'bg-red-950/75 border-red-700/70 text-red-100'
              : 'bg-amber-950/65 border-amber-700/65 text-amber-100'
          }`}
        >
          {state.status === 'HYPOTENSION_NOW' ? (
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
              {state.status === 'HYPOTENSION_NOW'
                ? `HYPOTENSION_NOW — Current MAP (${state.map.toFixed(1)} mmHg) is below 65 mmHg`
                : `RISK_NEXT_5_MIN — Predicted hypotension risk (${state.riskScore.toFixed(2)}) exceeds ${BP_RISK_THRESHOLD} threshold`}
            </p>
            <p className="text-xs opacity-90">
              {state.status === 'HYPOTENSION_NOW'
                ? 'Immediate threshold breach detected directly from SBP and DBP cuff readings.'
                : 'MAP is still above 65 mmHg, but downward slope and rolling statistics indicate rising risk of hypotension within the next 5 simulated minutes.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Split: Live MAP Chart (Left 2 cols) + Risk Score Gauge (Right 1 col) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        <div className="xl:col-span-2 p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Mean Arterial Pressure (MAP) Over Patient Time
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                MAP = (SBP + 2 × DBP) ÷ 3 · Minute {state.minute}
              </p>
            </div>
            <div className="flex items-baseline gap-4 font-mono tabular-nums">
              <div>
                <span className="text-xs text-slate-400 mr-1.5">SBP/DBP</span>
                <span className="text-sm font-semibold text-slate-200">
                  {state.sbp.toFixed(0)}/{state.dbp.toFixed(0)}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 mr-1.5">MAP</span>
                <span
                  className={`text-xl font-bold ${
                    state.map < BP_HYPOTENSION_THRESHOLD
                      ? 'text-red-400'
                      : 'text-sky-300'
                  }`}
                >
                  {state.map.toFixed(1)}
                </span>
                <span className="text-xs text-slate-400 ml-1">mmHg</span>
              </div>
            </div>
          </div>

          <ChartCanvas
            labels={labels}
            datasets={mapDatasets}
            yMin={45}
            yMax={115}
            yUnit="mmHg"
            xLabel="Simulated Patient Time (Minutes)"
            yLabel="MAP (mmHg)"
            referenceLines={mapRefLines}
            heightClass="h-64"
            emptyMessage="Press Start to stream simulated minute-by-minute blood pressure."
          />

          <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800/80">
            <strong className="text-slate-200 font-medium">
              What the edge device is doing:
            </strong>{' '}
            Every simulated minute, the monitor converts SBP and DBP into Mean Arterial Pressure (MAP) and updates a 10-minute rolling window. It computes trend features (mean, minimum, spread, linear slope, and latest step change) to flag dropping blood pressure before it crosses the red 65 mmHg hypotension line.
          </p>
        </div>

        {/* Risk Score Gauge Card */}
        <div className="p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Hypotension Risk Score (0–1)
            </h2>
            <p className="text-xs text-amber-300/90 mt-1">
              Simplified stand-in for course logistic regression model
            </p>
          </div>

          {/* Semicircular SVG Gauge */}
          <div className="flex flex-col items-center justify-center py-2">
            <svg
              viewBox="0 0 200 118"
              className="w-52 h-32 overflow-visible"
              role="img"
              aria-label={`Hypotension risk score ${state.riskScore.toFixed(2)} out of 1.00`}
            >
              {/* Background track */}
              <path
                d="M 24 102 A 76 76 0 0 1 176 102"
                fill="none"
                stroke="#1E293B"
                strokeWidth="14"
                strokeLinecap="round"
              />
              {/* Active arc */}
              <path
                d="M 24 102 A 76 76 0 0 1 176 102"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={semiCircumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
              {/* Threshold marker at 0.55 (angle = 180 * 0.55 = 99 deg from left) */}
              {(() => {
                const angleRad = Math.PI * (1 - BP_RISK_THRESHOLD);
                const x1 = 100 + 64 * Math.cos(angleRad);
                const y1 = 102 - 64 * Math.sin(angleRad);
                const x2 = 100 + 88 * Math.cos(angleRad);
                const y2 = 102 - 88 * Math.sin(angleRad);
                return (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#FBBF24"
                    strokeWidth="2.5"
                  />
                );
              })()}
              <text
                x="100"
                y="84"
                textAnchor="middle"
                className="fill-slate-50 font-mono font-bold"
                fontSize="28"
              >
                {state.riskScore.toFixed(2)}
              </text>
              <text
                x="100"
                y="104"
                textAnchor="middle"
                className="fill-slate-400 font-mono"
                fontSize="11"
              >
                {riskPct}% probability
              </text>
            </svg>
          </div>

          {/* Linear Progress Bar with Threshold Marker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>0.00 (Low)</span>
              <span className="text-amber-300">Alert ≥ {BP_RISK_THRESHOLD}</span>
              <span>1.00 (High)</span>
            </div>
            <div className="relative h-3 w-full rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${riskPct}%`,
                  backgroundColor: gaugeColor,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                style={{ left: `${thresholdPct}%` }}
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 leading-relaxed space-y-1">
            <p>
              Uses a weighted sigmoid <span className="font-mono text-slate-300">σ(z)</span> over the 6 rolling MAP features as an interactive stand-in for the trained logistic regression classifier.
            </p>
            <p className="font-mono text-[11px] text-slate-500">
              Patient profile randomized on Reset (press Reset to test another patient).
            </p>
          </div>
        </div>
      </div>

      {/* Rolling 10-Reading Feature Vector */}
      <div className="p-5 rounded-xl bg-[#0F1B2E] border border-slate-800/90 shadow-md shadow-slate-950/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">
            Rolling 10-Minute Feature Extraction
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Window filled: {state.rollingMaps.length}/{BP_WINDOW_SIZE} readings
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-1">
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Latest MAP</p>
            <p className="text-lg font-mono font-semibold tabular-nums text-slate-100">
              {features ? `${features.latest.toFixed(1)}` : '—'}
              <span className="text-xs text-slate-500 ml-1">mmHg</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-400">10-Min Mean</p>
            <p className="text-lg font-mono font-semibold tabular-nums text-slate-100">
              {features ? `${features.mean.toFixed(1)}` : '—'}
              <span className="text-xs text-slate-500 ml-1">mmHg</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-400">10-Min Min</p>
            <p
              className={`text-lg font-mono font-semibold tabular-nums ${
                features && features.min < BP_HYPOTENSION_THRESHOLD
                  ? 'text-red-400'
                  : 'text-slate-100'
              }`}
            >
              {features ? `${features.min.toFixed(1)}` : '—'}
              <span className="text-xs text-slate-500 ml-1">mmHg</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-400">Spread (Max−Min)</p>
            <p className="text-lg font-mono font-semibold tabular-nums text-slate-100">
              {features ? `${features.spread.toFixed(1)}` : '—'}
              <span className="text-xs text-slate-500 ml-1">mmHg</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-400">Linear Slope</p>
            <p
              className={`text-lg font-mono font-semibold tabular-nums ${
                features && features.slope < -0.5
                  ? 'text-amber-300'
                  : 'text-slate-100'
              }`}
            >
              {features
                ? `${features.slope >= 0 ? '+' : ''}${features.slope.toFixed(2)}`
                : '—'}
              <span className="text-xs text-slate-500 ml-1">/min</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-400">Recent Change</p>
            <p
              className={`text-lg font-mono font-semibold tabular-nums ${
                features && features.recentChange < -1.5
                  ? 'text-amber-300'
                  : 'text-slate-100'
              }`}
            >
              {features
                ? `${features.recentChange >= 0 ? '+' : ''}${features.recentChange.toFixed(1)}`
                : '—'}
              <span className="text-xs text-slate-500 ml-1">Δ</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
