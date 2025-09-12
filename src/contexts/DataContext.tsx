// src/contexts/DataContext.tsx
import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from "react";

// --- Type Definitions ---
export type ControlLimits = {
  ucl: number;
  cl: number;
  lcl: number;
  estimatedStdDev: number | null;
};

export type DataPoint = {
  subgroupId: string;
  values: number[];
  date?: string;
  productionNumber?: string;
  variable?: string;
  productionType?: string;
  parameter?: string;
};

export type ChartType = "xbar" | "r" | "c" | "p";

export type ProductionConfig = {
  variable: string;
  productionType: string;
  parameter: string;
  sampleSize: number;
  useManualLimits?: boolean;
  manualUcl?: number;
  manualCl?: number;
  manualLcl?: number;
};

// --- Context Interface ---
interface DataContextType {
  data: DataPoint[];
  setData: (data: DataPoint[]) => void;
  chartType: ChartType;
  setChartType: (chartType: ChartType) => void;
  controlLimits: ControlLimits | null;
  setControlLimits: (limits: ControlLimits | null) => void;
  productionConfig: ProductionConfig | null;
  setProductionConfig: (config: ProductionConfig) => void;
  addDataPoint: (dataPoint: DataPoint) => void;
  computeControlLimits: (
    currentProductionConfig: ProductionConfig,
    useManualOverride?: boolean,
    uclOverride?: number,
    clOverride?: number,
    lclOverride?: number
  ) => void;
  currentBatchData: DataPoint[];
  setCurrentBatchData: (data: DataPoint[]) => void;
  constants: { a2: number; d3: number; d4: number };
  setConstants: (constants: { a2: number; d3: number; d4: number }) => void;
}

// --- Initial Default Context Value ---
const defaultConstants = { a2: 0.577, d3: 0, d4: 2.115 };

const DataContext = createContext<DataContextType>({
  data: [],
  setData: () => {},
  chartType: "xbar",
  setChartType: () => {},
  controlLimits: null,
  setControlLimits: () => {},
  productionConfig: null,
  setProductionConfig: () => {},
  addDataPoint: () => {},
  computeControlLimits: () => {},
  currentBatchData: [],
  setCurrentBatchData: () => {},
  constants: defaultConstants,
  setConstants: () => {},
});

// --- Statistical Calculation Functions ---
function calculateMean(values: number[]): number {
  if (!values || values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + (typeof val === 'number' ? val : 0), 0);
  return sum / values.length;
}

function calculateRange(values: number[]): number {
  if (!values || values.length === 0) return 0;
  const numericValues = values.filter(val => typeof val === 'number');
  if (numericValues.length === 0) return 0;
  const max = Math.max(...numericValues);
  const min = Math.min(...numericValues);
  return max - min;
}

// --- Control Chart Constants ---
const controlChartConstants = {
  a2: { 2: 1.880, 3: 1.023, 4: 0.729, 5: 0.577, 6: 0.483, 7: 0.419, 8: 0.373, 9: 0.337, 10: 0.308 },
  d2: { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534, 7: 2.704, 8: 2.847, 9: 2.970, 10: 3.078 },
  d3: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0.076, 8: 0.136, 9: 0.184, 10: 0.223 },
  d4: { 2: 3.267, 3: 2.575, 4: 2.282, 5: 2.115, 6: 2.004, 7: 1.924, 8: 1.864, 9: 1.816, 10: 1.777 }
};

function calculateProcessStandardDeviationInternal(
  data: DataPoint[],
  chartType: ChartType,
  subgroupSize: number
): number | null {
  if (!data || data.length === 0 || subgroupSize < 1) return null;
  switch (chartType) {
    case 'xbar':
    case 'r': {
      const ranges = data.map(point => calculateRange(point.values));
      const averageRange = calculateMean(ranges);
      const d2 = controlChartConstants.d2[subgroupSize];
      if (d2 && d2 > 0) return averageRange / d2;
      return null;
    }
    case 'c': {
      const totalDefectsC = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
      const averageC = totalDefectsC / data.length;
      if (averageC < 0) return null;
      return Math.sqrt(averageC);
    }
    case 'p': {
      const totalDefectivesP = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
      const totalInspectedUnitsP = data.length * subgroupSize;
      if (totalInspectedUnitsP === 0) return null;
      const pBar = totalDefectivesP / totalInspectedUnitsP;
      if (pBar < 0 || pBar > 1) return null;
      return Math.sqrt((pBar * (1 - pBar)) / subgroupSize);
    }
    default:
      return null;
  }
}

function calculateControlLimitsInternal(
  data: DataPoint[],
  chartType: ChartType,
  subgroupSize: number
): ControlLimits | null {
  if (!data || data.length === 0 || subgroupSize < 1) return null;
  let cl: number, ucl: number, lcl: number, estimatedStdDev: number | null = null;
  estimatedStdDev = calculateProcessStandardDeviationInternal(data, chartType, subgroupSize);

  switch (chartType) {
    case 'xbar': {
      const subgroupMeans = data.map(point => calculateMean(point.values));
      const averageOfMeans = calculateMean(subgroupMeans);
      const averageRangeForXbar = calculateMean(data.map(point => calculateRange(point.values)));
      const a2 = controlChartConstants.a2[subgroupSize];
      if (a2 === undefined) return null;
      cl = averageOfMeans;
      ucl = averageOfMeans + a2 * averageRangeForXbar;
      lcl = averageOfMeans - a2 * averageRangeForXbar;
      break;
    }
    case 'r': {
      const averageRange = calculateMean(data.map(point => calculateRange(point.values)));
      const d3 = controlChartConstants.d3[subgroupSize];
      const d4 = controlChartConstants.d4[subgroupSize];
      if (d3 === undefined || d4 === undefined) return null;
      cl = averageRange;
      ucl = d4 * averageRange;
      lcl = d3 * averageRange;
      if (lcl < 0) lcl = 0;
      break;
    }
    case 'c': {
      const totalCounts = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
      const averageCount = totalCounts / data.length;
      cl = averageCount;
      ucl = averageCount + 3 * Math.sqrt(averageCount);
      lcl = averageCount - 3 * Math.sqrt(averageCount);
      if (lcl < 0) lcl = 0;
      break;
    }
    case 'p': {
      const totalDefectives = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
      const totalInspected = data.length * subgroupSize;
      if (totalInspected === 0) return null;
      const pBar = totalDefectives / totalInspected;
      const stdDevP = Math.sqrt((pBar * (1 - pBar)) / subgroupSize);
      cl = pBar;
      ucl = pBar + 3 * stdDevP;
      lcl = pBar - 3 * stdDevP;
      if (lcl < 0) lcl = 0;
      break;
    }
    default:
      return null;
  }

  if (!Number.isFinite(ucl) || !Number.isFinite(cl) || !Number.isFinite(lcl) || (estimatedStdDev !== null && !Number.isFinite(estimatedStdDev))) {
    return null;
  }

  return { ucl, cl, lcl, estimatedStdDev };
}

function isOutOfControlInternal(pointValue: number, controlLimits: { ucl: number; lcl: number }): boolean {
  if (!controlLimits || typeof pointValue !== 'number' || !Number.isFinite(pointValue)) return false;
  return pointValue > controlLimits.ucl || pointValue < controlLimits.lcl;
}

// --- DataProvider Component ---
export const DataProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<DataPoint[]>([]);
  const [chartType, setChartType] = useState<ChartType>("xbar");
  const [controlLimits, setControlLimits] = useState<ControlLimits | null>(null);
  const [productionConfig, setProductionConfigInternal] = useState<ProductionConfig | null>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("productionConfig");
      const parsedConfig = stored ? JSON.parse(stored) : null;
      if (parsedConfig && typeof parsedConfig.useManualLimits === 'undefined') {
        parsedConfig.useManualLimits = false;
      }
      return parsedConfig;
    }
    return null;
  });
  const [currentBatchData, setCurrentBatchData] = useState<DataPoint[]>([]);
  const [constants, setConstants] = useState(defaultConstants);

  const addDataPoint = useCallback((dataPoint: DataPoint) => {
    setData(prev => [...prev, dataPoint]);
  }, []);

  const saveProductionConfig = useCallback((config: ProductionConfig) => {
    setProductionConfigInternal(config);
    if (typeof window !== 'undefined') {
      localStorage.setItem("productionConfig", JSON.stringify(config));
    }
  }, []);

  const computeControlLimits = useCallback((
    currentProductionConfig: ProductionConfig,
    useManualOverride?: boolean,
    uclOverride?: number,
    clOverride?: number,
    lclOverride?: number
  ) => {
    if (!data || data.length === 0 || !chartType || !currentProductionConfig || currentProductionConfig.sampleSize <= 0) {
      setControlLimits(null);
      return;
    }
    const subgroupSize = currentProductionConfig.sampleSize;
    let computedLimits: ControlLimits | null = null;
    const shouldUseManual = useManualOverride !== undefined ? useManualOverride : (currentProductionConfig.useManualLimits || false);

    if (shouldUseManual && uclOverride !== undefined && clOverride !== undefined && lclOverride !== undefined) {
      const estimatedStdDev = calculateProcessStandardDeviationInternal(data, chartType, subgroupSize);
      computedLimits = {
        ucl: uclOverride,
        cl: clOverride,
        lcl: lclOverride,
        estimatedStdDev
      };
      if (!Number.isFinite(computedLimits.ucl) || !Number.isFinite(computedLimits.cl) || !Number.isFinite(computedLimits.lcl)) {
        setControlLimits(null);
        return;
      }
    } else {
      computedLimits = calculateControlLimitsInternal(data, chartType, subgroupSize);
    }

    if (computedLimits) {
      setControlLimits(computedLimits);
    } else {
      setControlLimits(null);
    }
  }, [data, chartType]);

  const contextValue = useMemo(() => ({
    data,
    setData,
    chartType,
    setChartType,
    controlLimits,
    setControlLimits,
    productionConfig,
    setProductionConfig: saveProductionConfig,
    addDataPoint,
    computeControlLimits,
    currentBatchData,
    setCurrentBatchData,
    constants,
    setConstants,
  }), [
    data,
    chartType,
    controlLimits,
    productionConfig,
    saveProductionConfig,
    addDataPoint,
    computeControlLimits,
    currentBatchData,
    constants,
    setConstants,
  ]);

  return (
    <DataContext.Provider value={contextValue}>
      {children}
    </DataContext.Provider>
  );
};

// --- useData Hook ---
export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error("useData must be used within a DataProvider");
  }
  return context;
};

// --- Export internal functions for ChartVisualization to use ---
export { calculateMean, calculateRange, isOutOfControlInternal as isOutOfControl };
