import type {
  ArdsStatus,
  BpFeatures,
  BpStatus,
  HeatCategory,
  PatientId,
  PatientPreset,
} from '../types/simulator';

// --- General Utilities ---

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function roundTo(val: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

/** Box-Muller Gaussian random noise generator */
export function gaussianNoise(mean = 0, stdDev = 1): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return mean + z * stdDev;
}

export function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ============================================================
// CASE STUDY I — Pulse Oximeter (ARDS Detection)
// ============================================================

export const ARDS_FIO2_FIXED = 40; // 40% FiO2
export const ARDS_PERFUSION_THRESHOLD = 0.5; // Perfusion index < 0.50% -> POOR_SIGNAL
export const ARDS_SPO2_ACTIVATION = 97; // Compute S/F when SpO2 <= 97%
export const ARDS_MEDIAN_WINDOW = 30; // Last 30 valid non-POOR_SIGNAL readings
export const ARDS_WARMUP_MIN_SAMPLES = 3; // Wait for 3 valid S/F readings before classifying

export function computeSFRatio(spo2: number, fio2 = ARDS_FIO2_FIXED): number {
  return (spo2 / fio2) * 100;
}

export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function classifyARDS(
  smoothedSF: number | null,
  validCount: number
): ArdsStatus {
  if (smoothedSF === null || validCount < ARDS_WARMUP_MIN_SAMPLES) {
    return 'WARMING_UP';
  }
  if (smoothedSF <= 148) return 'SEVERE_RANGE';
  if (smoothedSF <= 235) return 'MODERATE_RANGE';
  if (smoothedSF <= 315) return 'MILD_RANGE';
  return 'NORMAL';
}

// ============================================================
// CASE STUDY II — BP Monitor (Hypotension Prediction)
// ============================================================

export const BP_HYPOTENSION_THRESHOLD = 65; // MAP < 65 mmHg
export const BP_RISK_THRESHOLD = 0.55; // Stand-in logistic threshold for RISK_NEXT_5_MIN
export const BP_WINDOW_SIZE = 10;

export function computeMAP(sbp: number, dbp: number): number {
  return (sbp + 2 * dbp) / 3;
}

/**
 * Extracts rolling-window features over up to the last 10 MAP readings:
 * latest, mean, min, spread (max - min), OLS linear slope, and recent change.
 */
export function extractRollingBPFeatures(windowMaps: number[]): BpFeatures | null {
  const n = windowMaps.length;
  if (n === 0) return null;

  const latest = windowMaps[n - 1];
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;

  for (let i = 0; i < n; i++) {
    const val = windowMaps[i];
    sum += val;
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const mean = sum / n;
  const spread = max - min;
  const recentChange = n >= 2 ? windowMaps[n - 1] - windowMaps[n - 2] : 0;

  // Ordinary least squares linear slope (mmHg per minute)
  let slope = 0;
  if (n >= 2) {
    const xMean = (n - 1) / 2;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      const dx = i - xMean;
      num += dx * (windowMaps[i] - mean);
      den += dx * dx;
    }
    slope = den > 0 ? num / den : 0;
  }

  return {
    windowSize: n,
    latest,
    mean,
    min,
    max,
    spread,
    slope,
    recentChange,
  };
}

/**
 * Simplified stand-in logistic regression (sigmoid) over the 6 rolling MAP features.
 * Produces a 0–1 hypotension risk score for educational demonstration.
 */
export function computeStandInHypotensionRisk(features: BpFeatures | null): number {
  if (!features) return 0;

  // Weighted linear combination anchored around clinical risk boundaries
  const z =
    -2.35 +
    0.14 * (75 - features.latest) +
    0.08 * (78 - features.mean) +
    0.10 * (72 - features.min) +
    0.05 * features.spread +
    0.95 * -features.slope +
    0.18 * -features.recentChange;

  const prob = 1 / (1 + Math.exp(-z));
  return clamp(prob, 0, 1);
}

export function classifyBPStatus(
  currentMap: number,
  riskScore: number
): BpStatus {
  if (currentMap < BP_HYPOTENSION_THRESHOLD) {
    return 'HYPOTENSION_NOW';
  }
  if (riskScore >= BP_RISK_THRESHOLD) {
    return 'RISK_NEXT_5_MIN';
  }
  return 'STABLE';
}

// ============================================================
// CASE STUDY III — Body Composition Scale (Heat Index)
// ============================================================

export const HEAT_CATEGORIES: HeatCategory[] = [
  'NORMAL',
  'CAUTION',
  'EXTREME_CAUTION',
  'DANGER',
  'EXTREME_DANGER',
];

export const PATIENT_PRESETS: Record<PatientId, PatientPreset> = {
  P001: {
    id: 'P001',
    name: 'P001 — Baseline Adult',
    summary: '72.0 kg · 1.75 m (BMI 23.5) · 58.0% baseline body water',
    baselineWeightKg: 72.0,
    heightM: 1.75,
    baselineBodyWaterPct: 58.0,
  },
  P002: {
    id: 'P002',
    name: 'P002 — Higher-Risk Profile',
    summary: '97.5 kg · 1.74 m (BMI 32.2) · 48.8% baseline body water',
    baselineWeightKg: 97.5,
    heightM: 1.74,
    baselineBodyWaterPct: 48.8,
  },
};

/**
 * Standard National Weather Service (NWS) Rothfusz regression formula for Heat Index (°F),
 * including Steadman's simple formula below 80°F and official low/high humidity adjustments.
 */
export function computeRothfuszHeatIndex(tempF: number, rh: number): number {
  const T = tempF;
  const R = clamp(rh, 0, 100);

  // Steadman simple approximation first (per official NWS algorithm)
  const simpleHI = 0.5 * (T + 61.0 + (T - 68.0) * 1.2 + R * 0.094);
  if ((simpleHI + T) / 2 < 80) {
    return simpleHI;
  }

  // Full Rothfusz multiple regression equation
  let hi =
    -42.379 +
    2.04901523 * T +
    10.14333127 * R -
    0.22475541 * T * R -
    0.00683783 * T * T -
    0.05481717 * R * R +
    0.00122874 * T * T * R +
    0.00085282 * T * R * R -
    0.00000199 * T * T * R * R;

  // Low-humidity adjustment
  if (R < 13 && T >= 80 && T <= 112) {
    const adj = ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    hi -= adj;
  }
  // High-humidity adjustment
  else if (R > 85 && T >= 80 && T <= 87) {
    const adj = ((R - 85) / 10) * ((87 - T) / 5);
    hi += adj;
  }

  return hi;
}

export function getBaseHeatCategoryIndex(heatIndexF: number): number {
  if (heatIndexF >= 125) return 4; // EXTREME_DANGER
  if (heatIndexF >= 103) return 3; // DANGER
  if (heatIndexF >= 90) return 2; // EXTREME_CAUTION
  if (heatIndexF >= 80) return 1; // CAUTION
  return 0; // NORMAL
}

export function evaluateHeatPersonalization(
  baseIndex: number,
  weightLossPct: number,
  bodyWaterPct: number,
  bmi: number
): {
  personalizedIndex: number;
  personalizedCategory: HeatCategory;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (weightLossPct >= 2.0) {
    reasons.push(`Weight loss ${weightLossPct.toFixed(1)}% (≥ 2%)`);
  }
  if (bodyWaterPct < 50.0) {
    reasons.push(`Body water ${bodyWaterPct.toFixed(1)}% (< 50%)`);
  }
  if (bmi >= 30.0) {
    reasons.push(`BMI ${bmi.toFixed(1)} (≥ 30)`);
  }

  const personalizedIndex =
    reasons.length > 0 ? Math.min(4, baseIndex + 1) : baseIndex;

  return {
    personalizedIndex,
    personalizedCategory: HEAT_CATEGORIES[personalizedIndex],
    reasons,
  };
}
