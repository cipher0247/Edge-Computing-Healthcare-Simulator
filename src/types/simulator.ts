export type NavView = 'home' | 'ards' | 'bp' | 'heat';

// --- Case Study I: Pulse Oximeter (ARDS) ---
export type ArdsStatus =
  | 'IDLE'
  | 'WARMING_UP'
  | 'NORMAL'
  | 'MILD_RANGE'
  | 'MODERATE_RANGE'
  | 'SEVERE_RANGE';

export interface ArdsDataPoint {
  tick: number;
  label: string;
  spo2: number;
  fio2: number;
  perfusionIndex: number;
  poorSignal: boolean;
  instantSF: number | null;
  smoothedSF: number | null;
}

export interface ArdsLogEntry {
  id: number;
  tick: number;
  timeLabel: string;
  type: 'READING' | 'POOR_SIGNAL' | 'ALERT' | 'SYSTEM';
  message: string;
  spo2?: number;
  perfusionIndex?: number;
  smoothedSF?: number | null;
}

export interface ArdsState {
  isRunning: boolean;
  tick: number;
  spo2: number;
  fio2: number;
  perfusionIndex: number;
  poorSignal: boolean;
  poorSignalCount: number;
  validSfWindow: number[]; // Up to last 30 non-POOR_SIGNAL readings where SpO2 <= 97
  smoothedSF: number | null;
  status: ArdsStatus;
  alertActive: boolean;
  history: ArdsDataPoint[];
  logs: ArdsLogEntry[];
}

// --- Case Study II: BP Monitor (Hypotension) ---
export type BpStatus = 'IDLE' | 'STABLE' | 'RISK_NEXT_5_MIN' | 'HYPOTENSION_NOW';
export type BpTrajectory = 'declining' | 'stable';

export interface BpFeatures {
  windowSize: number;
  latest: number;
  mean: number;
  min: number;
  max: number;
  spread: number;
  slope: number;
  recentChange: number;
}

export interface BpDataPoint {
  minute: number;
  label: string;
  sbp: number;
  dbp: number;
  map: number;
  riskScore: number;
  status: BpStatus;
}

export interface BpState {
  isRunning: boolean;
  patientCode: string;
  trajectory: BpTrajectory;
  minute: number;
  sbp: number;
  dbp: number;
  map: number;
  rollingMaps: number[]; // Up to last 10 readings
  features: BpFeatures | null;
  riskScore: number;
  status: BpStatus;
  history: BpDataPoint[];
}

// --- Case Study III: Body Composition Scale (Heat Index) ---
export type PatientId = 'P001' | 'P002';

export type HeatCategory =
  | 'NORMAL'
  | 'CAUTION'
  | 'EXTREME_CAUTION'
  | 'DANGER'
  | 'EXTREME_DANGER';

export interface PatientPreset {
  id: PatientId;
  name: string;
  summary: string;
  baselineWeightKg: number;
  heightM: number;
  baselineBodyWaterPct: number;
}

export interface HeatDataPoint {
  tick: number;
  label: string;
  roomTempF: number;
  humidityPct: number;
  heatIndexF: number;
  weightLossPct: number;
  bodyWaterPct: number;
}

export interface HeatPatientState {
  patientId: PatientId;
  isRunning: boolean;
  tick: number;
  roomTempF: number;
  humidityPct: number;
  heatIndexF: number;
  weightKg: number;
  weightLossPct: number;
  bodyWaterPct: number;
  bmi: number;
  baseCategoryIndex: number;
  baseCategory: HeatCategory;
  personalizedCategoryIndex: number;
  personalizedCategory: HeatCategory;
  escalationReasons: string[];
  history: HeatDataPoint[];
}

export interface HeatState {
  selectedPatient: PatientId;
  patients: Record<PatientId, HeatPatientState>;
}

// --- Chart.js CDN Global Declaration ---
export interface ChartInstance {
  data: {
    labels?: unknown[];
    datasets: Array<Record<string, unknown>>;
  };
  options: Record<string, unknown>;
  update: (mode?: string) => void;
  destroy: () => void;
  resize: () => void;
}

export interface ChartConstructor {
  new (
    ctx: HTMLCanvasElement | CanvasRenderingContext2D,
    config: Record<string, unknown>
  ): ChartInstance;
}

declare global {
  interface Window {
    Chart?: ChartConstructor;
  }
}
