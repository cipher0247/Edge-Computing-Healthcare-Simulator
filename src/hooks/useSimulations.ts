import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArdsLogEntry,
  ArdsState,
  BpState,
  BpTrajectory,
  HeatPatientState,
  HeatState,
  PatientId,
} from '../types/simulator';
import {
  ARDS_FIO2_FIXED,
  ARDS_MEDIAN_WINDOW,
  ARDS_PERFUSION_THRESHOLD,
  ARDS_SPO2_ACTIVATION,
  BP_WINDOW_SIZE,
  HEAT_CATEGORIES,
  PATIENT_PRESETS,
  clamp,
  classifyARDS,
  classifyBPStatus,
  computeMAP,
  computeMedian,
  computeRothfuszHeatIndex,
  computeSFRatio,
  computeStandInHypotensionRisk,
  evaluateHeatPersonalization,
  extractRollingBPFeatures,
  formatSeconds,
  gaussianNoise,
  getBaseHeatCategoryIndex,
  roundTo,
} from '../simulators/edgeMath';

const MAX_HISTORY_POINTS = 90;
const MAX_ARDS_LOGS = 80;

// ============================================================
// Initial State Factories
// ============================================================

function createInitialArdsState(): ArdsState {
  const startSpo2 = roundTo(98.1 + Math.random() * 0.5, 1);
  return {
    isRunning: false,
    tick: 0,
    spo2: startSpo2,
    fio2: ARDS_FIO2_FIXED,
    perfusionIndex: roundTo(2.4 + Math.random() * 1.2, 2),
    poorSignal: false,
    poorSignalCount: 0,
    validSfWindow: [],
    smoothedSF: null,
    status: 'IDLE',
    alertActive: false,
    history: [],
    logs: [
      {
        id: 1,
        tick: 0,
        timeLabel: '00:00',
        type: 'SYSTEM',
        message: 'Virtual pulse oximeter initialized. Press Start to stream SpO2 at 1 Hz.',
      },
    ],
  };
}

function createInitialBpState(): BpState {
  // Randomly choose declining or stable patient trajectory at start/reset
  const trajectory: BpTrajectory = Math.random() < 0.55 ? 'declining' : 'stable';
  const codeNum = 100 + Math.floor(Math.random() * 899);
  const sbp =
    trajectory === 'declining'
      ? roundTo(114 + Math.random() * 6, 1)
      : roundTo(118 + Math.random() * 8, 1);
  const dbp =
    trajectory === 'declining'
      ? roundTo(73 + Math.random() * 4, 1)
      : roundTo(76 + Math.random() * 5, 1);
  const map = roundTo(computeMAP(sbp, dbp), 1);

  return {
    isRunning: false,
    patientCode: `VP-${codeNum}`,
    trajectory,
    minute: 0,
    sbp,
    dbp,
    map,
    rollingMaps: [],
    features: null,
    riskScore: 0,
    status: 'IDLE',
    history: [],
  };
}

function createInitialHeatPatientState(patientId: PatientId): HeatPatientState {
  const preset = PATIENT_PRESETS[patientId];
  const roomTempF = roundTo(77.5 + Math.random() * 1.2, 1);
  const humidityPct = roundTo(53 + Math.random() * 4, 1);
  const heatIndexF = roundTo(computeRothfuszHeatIndex(roomTempF, humidityPct), 1);
  const bmi = roundTo(preset.baselineWeightKg / (preset.heightM * preset.heightM), 1);
  const baseCategoryIndex = getBaseHeatCategoryIndex(heatIndexF);
  const baseCategory = HEAT_CATEGORIES[baseCategoryIndex];
  const personalization = evaluateHeatPersonalization(
    baseCategoryIndex,
    0,
    preset.baselineBodyWaterPct,
    bmi
  );

  return {
    patientId,
    isRunning: false,
    tick: 0,
    roomTempF,
    humidityPct,
    heatIndexF,
    weightKg: preset.baselineWeightKg,
    weightLossPct: 0,
    bodyWaterPct: preset.baselineBodyWaterPct,
    bmi,
    baseCategoryIndex,
    baseCategory,
    personalizedCategoryIndex: personalization.personalizedIndex,
    personalizedCategory: personalization.personalizedCategory,
    escalationReasons: personalization.reasons,
    history: [],
  };
}

function createInitialHeatState(): HeatState {
  return {
    selectedPatient: 'P001',
    patients: {
      P001: createInitialHeatPatientState('P001'),
      P002: createInitialHeatPatientState('P002'),
    },
  };
}

// ============================================================
// Simulation Step Functions
// ============================================================

function stepArdsState(prev: ArdsState, nextLogId: () => number): ArdsState {
  const nextTick = prev.tick + 1;
  const timeLabel = formatSeconds(nextTick);

  // Underlying physiological SpO2 drift (slower near 98–94% so Mild is clearly visible, then steady descent)
  const driftRate = prev.spo2 > 94.5 ? -0.24 : prev.spo2 > 64 ? -0.58 : -0.32;
  const trueNextSpo2 = clamp(
    prev.spo2 + driftRate + gaussianNoise(0, 0.32),
    53.5,
    99.5
  );

  // Perfusion index: occasionally dips below 0.50% (~14% probability) to simulate motion/cold-finger artifact
  const triggerLowPerfusion = Math.random() < 0.14;
  const perfusionIndex = triggerLowPerfusion
    ? roundTo(0.12 + Math.random() * 0.34, 2)
    : roundTo(clamp(2.5 + gaussianNoise(0, 0.85), 0.75, 5.2), 2);

  const poorSignal = perfusionIndex < ARDS_PERFUSION_THRESHOLD;

  // Sensor reading may show motion artifact during poor perfusion, but we keep true drift track cleanly
  const reportedSpo2 = poorSignal
    ? roundTo(clamp(trueNextSpo2 + gaussianNoise(-4.5, 3.2), 45, 99), 1)
    : roundTo(trueNextSpo2, 1);

  let validSfWindow = prev.validSfWindow;
  let instantSF: number | null = null;
  let poorSignalCount = prev.poorSignalCount;

  const newLogs: ArdsLogEntry[] = [];

  if (poorSignal) {
    poorSignalCount += 1;
    newLogs.push({
      id: nextLogId(),
      tick: nextTick,
      timeLabel,
      type: 'POOR_SIGNAL',
      message: `POOR_SIGNAL (PI ${perfusionIndex.toFixed(2)}% < ${ARDS_PERFUSION_THRESHOLD}%) — Reading excluded from S/F buffer`,
      spo2: reportedSpo2,
      perfusionIndex,
    });
  } else {
    if (reportedSpo2 <= ARDS_SPO2_ACTIVATION) {
      instantSF = roundTo(computeSFRatio(reportedSpo2, prev.fio2), 1);
      validSfWindow = [...prev.validSfWindow, instantSF].slice(-ARDS_MEDIAN_WINDOW);
    }
    newLogs.push({
      id: nextLogId(),
      tick: nextTick,
      timeLabel,
      type: 'READING',
      message:
        instantSF !== null
          ? `Valid reading · SpO2 ${reportedSpo2.toFixed(1)}% · PI ${perfusionIndex.toFixed(2)}% · S/F ${instantSF.toFixed(1)}`
          : `Valid reading · SpO2 ${reportedSpo2.toFixed(1)}% (> 97%, S/F inactive) · PI ${perfusionIndex.toFixed(2)}%`,
      spo2: reportedSpo2,
      perfusionIndex,
    });
  }

  const rawMedian = computeMedian(validSfWindow);
  const smoothedSF = rawMedian !== null ? roundTo(rawMedian, 1) : null;
  const nextStatus = classifyARDS(smoothedSF, validSfWindow.length);
  const alertActive = smoothedSF !== null && nextStatus !== 'WARMING_UP' && smoothedSF <= 315;

  if (nextStatus !== prev.status && prev.status !== 'IDLE') {
    newLogs.unshift({
      id: nextLogId(),
      tick: nextTick,
      timeLabel,
      type: 'ALERT',
      message: `Classification changed: ${prev.status} → ${nextStatus}${
        smoothedSF !== null ? ` (Median S/F: ${smoothedSF.toFixed(1)})` : ''
      }`,
      smoothedSF,
    });
  }

  const nextPoint = {
    tick: nextTick,
    label: timeLabel,
    spo2: reportedSpo2,
    fio2: prev.fio2,
    perfusionIndex,
    poorSignal,
    instantSF,
    smoothedSF,
  };

  return {
    ...prev,
    tick: nextTick,
    // Keep underlying SpO2 anchor smooth even if current tick had a poor-signal artifact
    spo2: poorSignal ? roundTo(trueNextSpo2, 1) : reportedSpo2,
    perfusionIndex,
    poorSignal,
    poorSignalCount,
    validSfWindow,
    smoothedSF,
    status: nextStatus,
    alertActive,
    history: [...prev.history, nextPoint].slice(-MAX_HISTORY_POINTS),
    logs: [...newLogs, ...prev.logs].slice(0, MAX_ARDS_LOGS),
  };
}

function stepBpState(prev: BpState): BpState {
  const nextMinute = prev.minute + 1;
  let nextSbp = prev.sbp;
  let nextDbp = prev.dbp;

  if (prev.trajectory === 'declining') {
    // Brief initial plateau (first 2 mins), then steady downward drift with realistic noise
    const driftActive = nextMinute > 2;
    const sbpDrift = driftActive ? (prev.map > 60 ? -1.45 : -0.25) : -0.15;
    const dbpDrift = driftActive ? (prev.map > 60 ? -1.05 : -0.2) : -0.1;

    nextSbp = clamp(prev.sbp + sbpDrift + gaussianNoise(0, 1.35), 76, 145);
    nextDbp = clamp(prev.dbp + dbpDrift + gaussianNoise(0, 1.05), 42, 95);
  } else {
    // Stable patient: gentle Ornstein-Uhlenbeck mean reversion around healthy baseline
    const targetSbp = 121;
    const targetDbp = 77;
    nextSbp = clamp(
      prev.sbp + (targetSbp - prev.sbp) * 0.18 + gaussianNoise(0, 1.8),
      102,
      142
    );
    nextDbp = clamp(
      prev.dbp + (targetDbp - prev.dbp) * 0.18 + gaussianNoise(0, 1.35),
      64,
      94
    );
  }

  // Ensure realistic pulse pressure (SBP > DBP + 20)
  if (nextSbp < nextDbp + 20) {
    nextSbp = nextDbp + 20;
  }

  nextSbp = roundTo(nextSbp, 1);
  nextDbp = roundTo(nextDbp, 1);
  const nextMap = roundTo(computeMAP(nextSbp, nextDbp), 1);

  const rollingMaps = [...prev.rollingMaps, nextMap].slice(-BP_WINDOW_SIZE);
  const features = extractRollingBPFeatures(rollingMaps);
  const riskScore = roundTo(computeStandInHypotensionRisk(features), 3);
  const status = classifyBPStatus(nextMap, riskScore);

  const nextPoint = {
    minute: nextMinute,
    label: `${nextMinute}m`,
    sbp: nextSbp,
    dbp: nextDbp,
    map: nextMap,
    riskScore,
    status,
  };

  return {
    ...prev,
    minute: nextMinute,
    sbp: nextSbp,
    dbp: nextDbp,
    map: nextMap,
    rollingMaps,
    features,
    riskScore,
    status,
    history: [...prev.history, nextPoint].slice(-MAX_HISTORY_POINTS),
  };
}

function stepHeatPatientState(prev: HeatPatientState): HeatPatientState {
  const preset = PATIENT_PRESETS[prev.patientId];
  const nextTick = prev.tick + 1;

  // Slowly rising ambient room temperature with small thermal noise
  const nextRoomTempF = roundTo(
    clamp(prev.roomTempF + 0.42 + gaussianNoise(0, 0.14), 72, 108),
    1
  );

  // Random-walking relative humidity with gentle upward drift so Heat Index spans all NWS zones
  const nextHumidityPct = roundTo(
    clamp(prev.humidityPct + 0.24 + gaussianNoise(0, 1.55), 32, 88),
    1
  );

  const heatIndexF = roundTo(
    computeRothfuszHeatIndex(nextRoomTempF, nextHumidityPct),
    1
  );

  // Gradual sweat/fluid loss (weight declines slowly, crossing 2% around ~35–42 seconds)
  const lossIncrementKg = preset.baselineWeightKg * (0.00052 + Math.random() * 0.00022);
  const minAllowedWeight = preset.baselineWeightKg * 0.935;
  const nextWeightKg = roundTo(
    clamp(prev.weightKg - lossIncrementKg, minAllowedWeight, preset.baselineWeightKg),
    2
  );
  const weightLossPct = roundTo(
    ((preset.baselineWeightKg - nextWeightKg) / preset.baselineWeightKg) * 100,
    2
  );

  // Gradual body water decline
  const nextBodyWaterPct = roundTo(
    clamp(prev.bodyWaterPct - (0.14 + Math.random() * 0.07) + gaussianNoise(0, 0.03), 38, 65),
    1
  );

  const bmi = roundTo(nextWeightKg / (preset.heightM * preset.heightM), 1);

  const baseCategoryIndex = getBaseHeatCategoryIndex(heatIndexF);
  const baseCategory = HEAT_CATEGORIES[baseCategoryIndex];
  const personalization = evaluateHeatPersonalization(
    baseCategoryIndex,
    weightLossPct,
    nextBodyWaterPct,
    bmi
  );

  const nextPoint = {
    tick: nextTick,
    label: formatSeconds(nextTick),
    roomTempF: nextRoomTempF,
    humidityPct: nextHumidityPct,
    heatIndexF,
    weightLossPct,
    bodyWaterPct: nextBodyWaterPct,
  };

  return {
    ...prev,
    tick: nextTick,
    roomTempF: nextRoomTempF,
    humidityPct: nextHumidityPct,
    heatIndexF,
    weightKg: nextWeightKg,
    weightLossPct,
    bodyWaterPct: nextBodyWaterPct,
    bmi,
    baseCategoryIndex,
    baseCategory,
    personalizedCategoryIndex: personalization.personalizedIndex,
    personalizedCategory: personalization.personalizedCategory,
    escalationReasons: personalization.reasons,
    history: [...prev.history, nextPoint].slice(-MAX_HISTORY_POINTS),
  };
}

// ============================================================
// Main Hook Managing All Three Independent Simulations
// ============================================================

export function useSimulations() {
  const [ards, setArds] = useState<ArdsState>(createInitialArdsState);
  const [bp, setBp] = useState<BpState>(createInitialBpState);
  const [heat, setHeat] = useState<HeatState>(createInitialHeatState);

  const logIdRef = useRef(2);
  const nextLogId = useCallback(() => {
    const id = logIdRef.current;
    logIdRef.current += 1;
    return id;
  }, []);

  // Case Study I independent setInterval (1000 ms)
  useEffect(() => {
    if (!ards.isRunning) return;
    const timer = window.setInterval(() => {
      setArds((prev) => (prev.isRunning ? stepArdsState(prev, nextLogId) : prev));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ards.isRunning, nextLogId]);

  // Case Study II independent setInterval (1000 ms = 1 simulated minute)
  useEffect(() => {
    if (!bp.isRunning) return;
    const timer = window.setInterval(() => {
      setBp((prev) => (prev.isRunning ? stepBpState(prev) : prev));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [bp.isRunning]);

  // Case Study III independent setInterval for P001 (1000 ms)
  const p001Running = heat.patients.P001.isRunning;
  useEffect(() => {
    if (!p001Running) return;
    const timer = window.setInterval(() => {
      setHeat((prev) => ({
        ...prev,
        patients: {
          ...prev.patients,
          P001: prev.patients.P001.isRunning
            ? stepHeatPatientState(prev.patients.P001)
            : prev.patients.P001,
        },
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [p001Running]);

  // Case Study III independent setInterval for P002 (1000 ms)
  const p002Running = heat.patients.P002.isRunning;
  useEffect(() => {
    if (!p002Running) return;
    const timer = window.setInterval(() => {
      setHeat((prev) => ({
        ...prev,
        patients: {
          ...prev.patients,
          P002: prev.patients.P002.isRunning
            ? stepHeatPatientState(prev.patients.P002)
            : prev.patients.P002,
        },
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [p002Running]);

  // --- Controls: Case Study I ---
  const toggleArds = useCallback(() => {
    setArds((prev) => {
      const nextRunning = !prev.isRunning;
      const entry: ArdsLogEntry = {
        id: nextLogId(),
        tick: prev.tick,
        timeLabel: formatSeconds(prev.tick),
        type: 'SYSTEM',
        message: nextRunning ? 'Sensor stream started (1 Hz).' : 'Sensor stream paused.',
      };
      return {
        ...prev,
        isRunning: nextRunning,
        status: nextRunning && prev.status === 'IDLE' ? 'WARMING_UP' : prev.status,
        logs: [entry, ...prev.logs].slice(0, MAX_ARDS_LOGS),
      };
    });
  }, [nextLogId]);

  const resetArds = useCallback(() => {
    setArds(createInitialArdsState());
  }, []);

  // --- Controls: Case Study II ---
  const toggleBp = useCallback(() => {
    setBp((prev) => {
      const nextRunning = !prev.isRunning;
      return {
        ...prev,
        isRunning: nextRunning,
        status: nextRunning && prev.status === 'IDLE' ? 'STABLE' : prev.status,
      };
    });
  }, []);

  const resetBp = useCallback(() => {
    setBp(createInitialBpState());
  }, []);

  // --- Controls: Case Study III ---
  const selectHeatPatient = useCallback((patientId: PatientId) => {
    setHeat((prev) => ({ ...prev, selectedPatient: patientId }));
  }, []);

  const toggleHeatPatient = useCallback((patientId: PatientId) => {
    setHeat((prev) => ({
      ...prev,
      patients: {
        ...prev.patients,
        [patientId]: {
          ...prev.patients[patientId],
          isRunning: !prev.patients[patientId].isRunning,
        },
      },
    }));
  }, []);

  const resetHeatPatient = useCallback((patientId: PatientId) => {
    setHeat((prev) => ({
      ...prev,
      patients: {
        ...prev.patients,
        [patientId]: createInitialHeatPatientState(patientId),
      },
    }));
  }, []);

  const startBothHeatPatients = useCallback(() => {
    setHeat((prev) => ({
      ...prev,
      patients: {
        P001: { ...prev.patients.P001, isRunning: true },
        P002: { ...prev.patients.P002, isRunning: true },
      },
    }));
  }, []);

  const stopBothHeatPatients = useCallback(() => {
    setHeat((prev) => ({
      ...prev,
      patients: {
        P001: { ...prev.patients.P001, isRunning: false },
        P002: { ...prev.patients.P002, isRunning: false },
      },
    }));
  }, []);

  const resetAllHeatPatients = useCallback(() => {
    setHeat((prev) => ({
      ...prev,
      patients: {
        P001: createInitialHeatPatientState('P001'),
        P002: createInitialHeatPatientState('P002'),
      },
    }));
  }, []);

  return {
    ards,
    toggleArds,
    resetArds,
    bp,
    toggleBp,
    resetBp,
    heat,
    selectHeatPatient,
    toggleHeatPatient,
    resetHeatPatient,
    startBothHeatPatients,
    stopBothHeatPatients,
    resetAllHeatPatients,
  };
}
