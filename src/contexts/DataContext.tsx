// src/contexts/DataContext.tsx
import { createContext, useState, useContext, ReactNode, useCallback, useMemo } from "react";

// --- Type Definitions ---
export type ControlLimits = {
  ucl: number;
  cl: number;
  lcl: number;
  estimatedStdDev: number | null; // Added this property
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
  sampleSize: number; // This is crucial for control chart calculations (subgroup size)
  // New: Manual Control Limits Configuration
  useManualLimits?: boolean; // Optional flag to indicate if manual limits are used
  manualUcl?: number; // Optional manual UCL
  manualCl?: number;  // Optional manual CL
  manualLcl?: number; // Optional manual LCL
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
  // Modified computeControlLimits to accept productionConfig and optional overrides
  computeControlLimits: (
    currentProductionConfig: ProductionConfig, // Now a required parameter
    useManualOverride?: boolean,
    uclOverride?: number,
    clOverride?: number,
    lclOverride?: number
  ) => void;
  currentBatchData: DataPoint[]; // <-- ADD THIS
  setCurrentBatchData: (data: DataPoint[]) => void; // <-- AND THIS
}

// --- Initial Default Context Value ---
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
  currentBatchData: [], // <-- INITIALIZE THIS
  setCurrentBatchData: () => {}, // <-- INITIALIZE THIS
});

// --- Statistical Calculation Functions ---

/**
 * Calculates the mean (average) of an array of numbers.
 * @param values An array of numbers.
 * @returns The mean of the values, or 0 if the array is empty or contains non-numeric values.
 */
function calculateMean(values: number[]): number {
    if (!values || values.length === 0) return 0;
    const sum = values.reduce((acc, val) => acc + (typeof val === 'number' ? val : 0), 0);
    return sum / values.length;
}

/**
 * Calculates the range (max - min) of an array of numbers.
 * @param values An array of numbers.
 * @returns The range of the values, or 0 if the array is empty or contains non-numeric values.
 */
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
    a2: { // A2 for X-bar chart
        2: 1.880, 3: 1.023, 4: 0.729, 5: 0.577, 6: 0.483, 7: 0.419, 8: 0.373,
        9: 0.337, 10: 0.308, 11: 0.285, 12: 0.266, 13: 0.249, 14: 0.235, 15: 0.223
    },
    d2: { // d2 for estimating sigma from range
        2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534, 7: 2.704, 8: 2.847,
        9: 2.970, 10: 3.078, 11: 3.173, 12: 3.258, 13: 3.336, 14: 3.407, 15: 3.472
    },
    d3: { // D3 for R chart LCL (often 0 for small n)
        2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0.076, 8: 0.136,
        9: 0.184, 10: 0.223, 11: 0.256, 12: 0.283, 13: 0.307, 14: 0.328, 15: 0.347
    },
    d4: { // D4 for R chart UCL
        2: 3.267, 3: 2.575, 4: 2.282, 5: 2.115, 6: 2.004, 7: 1.924, 8: 1.864,
        9: 1.816, 10: 1.777, 11: 1.744, 12: 1.717, 13: 1.693, 14: 1.672, 15: 1.653
    }
};

/**
 * Calculates the estimated process standard deviation (sigma) based on chart type.
 */
function calculateProcessStandardDeviationInternal(
    data: DataPoint[],
    chartType: ChartType,
    subgroupSize: number
): number | null {
    if (!data || data.length === 0 || subgroupSize < 1) {
        console.error("calculateProcessStandardDeviationInternal: Invalid data or subgroup size provided.");
        return null;
    }

    switch (chartType) {
        case 'xbar':
        case 'r':
            const ranges = data.map(point => calculateRange(point.values));
            const averageRange = calculateMean(ranges);
            const d2 = controlChartConstants.d2[subgroupSize];

            if (d2 && d2 > 0) {
                return averageRange / d2;
            } else {
                console.error(`calculateProcessStandardDeviationInternal: d2 constant not found for subgroup size ${subgroupSize} or is zero.`);
                return null;
            }
        case 'c':
            const totalDefectsC = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
            const averageC = totalDefectsC / data.length;
            if (averageC < 0) return null;
            return Math.sqrt(averageC);
        case 'p':
            const totalDefectivesP = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
            const totalInspectedUnitsP = data.length * subgroupSize;

            if (totalInspectedUnitsP === 0) {
                console.error("calculateProcessStandardDeviationInternal: Total inspected units is zero for P chart.");
                return null;
            }
            const pBar = totalDefectivesP / totalInspectedUnitsP;

            if (pBar < 0 || pBar > 1) {
                console.error("calculateProcessStandardDeviationInternal: Calculated pBar is out of valid range (0-1) for P chart.");
                return null;
            }
            return Math.sqrt((pBar * (1 - pBar)) / subgroupSize);
        default:
            console.warn(`calculateProcessStandardDeviationInternal: Standard deviation estimation not defined for chart type: ${chartType}`);
            return null;
    }
}

/**
 * Calculates the control limits (UCL, CL, LCL) and estimated standard deviation for a given chart type.
 */
function calculateControlLimitsInternal(
    data: DataPoint[],
    chartType: ChartType,
    subgroupSize: number
): ControlLimits | null {
    if (!data || data.length === 0 || subgroupSize < 1) {
        console.error("calculateControlLimitsInternal: Invalid data or subgroup size provided.");
        return null;
    }

    let cl: number;
    let ucl: number;
    let lcl: number;
    let estimatedStdDev: number | null = null;

    // Always calculate estimated StdDev, regardless of whether limits are manual or auto
    estimatedStdDev = calculateProcessStandardDeviationInternal(data, chartType, subgroupSize);

    switch (chartType) {
        case 'xbar':
            const subgroupMeans = data.map(point => calculateMean(point.values));
            const averageOfMeans = calculateMean(subgroupMeans);

            const averageRangeForXbar = calculateMean(data.map(point => calculateRange(point.values)));
            const a2 = controlChartConstants.a2[subgroupSize];

            if (a2 === undefined) {
                console.error(`calculateControlLimitsInternal: A2 constant not found for subgroup size: ${subgroupSize}. Cannot calculate X-bar limits.`);
                return null;
            }

            cl = averageOfMeans;
            ucl = averageOfMeans + a2 * averageRangeForXbar;
            lcl = averageOfMeans - a2 * averageRangeForXbar;
            break;

        case 'r':
            const averageRange = calculateMean(data.map(point => calculateRange(point.values)));
            const d3 = controlChartConstants.d3[subgroupSize];
            const d4 = controlChartConstants.d4[subgroupSize];

            if (d3 === undefined || d4 === undefined) {
                console.error(`calculateControlLimitsInternal: D3 or D4 constant not found for subgroup size: ${subgroupSize}. Cannot calculate R limits.`);
                return null;
            }

            cl = averageRange;
            ucl = d4 * averageRange;
            lcl = d3 * averageRange;
            if (lcl < 0) lcl = 0;
            break;

        case 'c':
            const totalCounts = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
            const averageCount = totalCounts / data.length;

            cl = averageCount;
            ucl = averageCount + 3 * Math.sqrt(averageCount);
            lcl = averageCount - 3 * Math.sqrt(averageCount);
            if (lcl < 0) lcl = 0;
            break;

        case 'p':
            const totalDefectives = data.reduce((sum, point) => sum + (point.values[0] || 0), 0);
            const totalInspected = data.length * subgroupSize;

            if (totalInspected === 0) {
                console.error("calculateControlLimitsInternal: Total inspected units is zero. Cannot calculate P-chart limits.");
                return null;
            }

            const pBar = totalDefectives / totalInspected;
            const stdDevP = Math.sqrt((pBar * (1 - pBar)) / subgroupSize);

            cl = pBar;
            ucl = pBar + 3 * stdDevP;
            lcl = pBar - 3 * stdDevP;
            if (lcl < 0) lcl = 0;
            break;

        default:
            console.error(`calculateControlLimitsInternal: Unknown chart type: ${chartType}`);
            return null;
    }

    if (!Number.isFinite(ucl) || !Number.isFinite(cl) || !Number.isFinite(lcl) || (estimatedStdDev !== null && !Number.isFinite(estimatedStdDev))) {
        console.error("calculateControlLimitsInternal: Calculated limits or standard deviation resulted in non-finite numbers (NaN or Infinity). Check input data and calculations.");
        return null;
    }

    return { ucl, cl, lcl, estimatedStdDev };
}

/**
 * Determines if a data point is out of control based on UCL and LCL.
 */
function isOutOfControlInternal(pointValue: number, controlLimits: { ucl: number; lcl: number }): boolean {
    if (!controlLimits || typeof pointValue !== 'number' || !Number.isFinite(pointValue)) {
        return false;
    }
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
      // When loading from localStorage, ensure manual limits flags are correctly set
      const parsedConfig = stored ? JSON.parse(stored) : null;
      // Initialize useManualLimits based on stored config or default to false
      if (parsedConfig && typeof parsedConfig.useManualLimits === 'undefined') {
        parsedConfig.useManualLimits = false; // Default if not explicitly set
      }
      return parsedConfig;
    }
    return null;
  });
  const [currentBatchData, setCurrentBatchData] = useState<DataPoint[]>([]);

  const addDataPoint = useCallback((dataPoint: DataPoint) => {
    setData(prev => [...prev, dataPoint]);
  }, []);

  const saveProductionConfig = useCallback((config: ProductionConfig) => {
    setProductionConfigInternal(config);
    if (typeof window !== 'undefined') {
      localStorage.setItem("productionConfig", JSON.stringify(config));
    }
  }, []);

  // Modified: Function to compute control limits (auto or manual)
  const computeControlLimits = useCallback((
    currentProductionConfig: ProductionConfig, // Now a required parameter
    useManualOverride?: boolean, // New optional parameter
    uclOverride?: number,       // New optional parameter
    clOverride?: number,        // New optional parameter
    lclOverride?: number        // New optional parameter
  ) => {
    if (!data || data.length === 0 || !chartType || !currentProductionConfig || currentProductionConfig.sampleSize <= 0) {
      console.warn("Cannot compute control limits: Missing data, chart type, or valid production configuration (sample size).");
      setControlLimits(null); // Clear limits if cannot compute
      return;
    }

    const subgroupSize = currentProductionConfig.sampleSize;
    let computedLimits: ControlLimits | null = null;

    // Determine whether to use manual limits based on override or passed config
    const shouldUseManual = useManualOverride !== undefined ? useManualOverride : (currentProductionConfig.useManualLimits || false);

    if (shouldUseManual && uclOverride !== undefined && clOverride !== undefined && lclOverride !== undefined) {
      // If manual limits are enabled (either by override or config) AND overrides are provided, use them
      console.log("Using MANUAL limits from overrides in DataContext:", { uclOverride, clOverride, lclOverride });
      const estimatedStdDev = calculateProcessStandardDeviationInternal(data, chartType, subgroupSize);
      computedLimits = {
        ucl: uclOverride, // Use override
        cl: clOverride,   // Use override
        lcl: lclOverride, // Use override
        estimatedStdDev: estimatedStdDev // Always auto-calculate std dev
      };

      // Basic validation for manual limits
      if (!Number.isFinite(computedLimits.ucl) || !Number.isFinite(computedLimits.cl) || !Number.isFinite(computedLimits.lcl)) {
        console.error("Manual limits contain non-finite numbers. Please check input.");
        setControlLimits(null);
        return;
      }
      if (computedLimits.ucl < computedLimits.cl || computedLimits.lcl > computedLimits.cl) {
        console.warn("Manual limits are illogical (UCL < CL or LCL > CL).");
        // Optionally, set to null or show error to user
      }

    } else {
      console.log("Using AUTOMATIC limits in DataContext.");
      // Otherwise, calculate automatically
      computedLimits = calculateControlLimitsInternal(data, chartType, subgroupSize);
    }

    if (computedLimits) {
      setControlLimits(computedLimits);
    } else {
      setControlLimits(null);
      console.error("Failed to calculate control limits. Check data and configuration.");
    }
  }, [data, chartType]); // Removed productionConfig from dependencies!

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
    currentBatchData, // <-- add this
    setCurrentBatchData, // <-- add this
  }), [
    data,
    chartType,
    controlLimits,
    productionConfig, // productionConfig now contains manual limits info
    saveProductionConfig,
    addDataPoint,
    computeControlLimits,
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
