// src/components/ChartSelection.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { Switch } from "@/components/ui/switch"; // Import Switch component
import { Input } from "@/components/ui/input"; // Import Input component
import { ControlLimits } from "@/contexts/DataContext";

const ChartSelection = () => {
  const navigate = useNavigate();
  const {
    data,
    chartType,
    setChartType,
    productionConfig,
    controlLimits,
    computeControlLimits,
    setControlLimits,
    setProductionConfig,
  } = useData();

  // Check if data AND productionConfig (which holds sampleSize) are available and valid
  const hasDataAndConfig = data && data.length > 0 && productionConfig && productionConfig.sampleSize > 0;

  // State to track if the "Compute Control Limits" button has been clicked for the current chartType
  const [hasUserComputedLimits, setHasUserComputedLimits] = useState(false);

  // Local state for manual limits, initialized from productionConfig
  const [useManualLimitsLocal, setUseManualLimitsLocal] = useState(productionConfig?.useManualLimits || false);
  const [manualUcl, setManualUcl] = useState<number | ''>(productionConfig?.manualUcl ?? '');
  const [manualCl, setManualCl] = useState<number | ''>(productionConfig?.manualCl ?? '');
  const [manualLcl, setManualLcl] = useState<number | ''>(productionConfig?.manualLcl ?? '');


  // Effect to clear controlLimits and reset computed status when data or config changes,
  // or when entering this page if limits were previously computed.
  useEffect(() => {
    if (!hasDataAndConfig) {
      setControlLimits(null);
      setHasUserComputedLimits(false);
      // Reset local manual limits state if data/config is gone
      setUseManualLimitsLocal(false);
      setManualUcl('');
      setManualCl('');
      setManualLcl('');
    } else {
      // Sync local manual limits state with productionConfig on mount/config change
      setUseManualLimitsLocal(productionConfig?.useManualLimits || false);
      setManualUcl(productionConfig?.manualUcl ?? '');
      setManualCl(productionConfig?.manualCl ?? '');
      setManualLcl(productionConfig?.manualLcl ?? '');
    }
  }, [hasDataAndConfig, setControlLimits, productionConfig]);

  // Handle explicit click of "Compute Control Limits" button
  const handleComputeLimitsClick = () => {
    if (!hasDataAndConfig) {
      toast({
        variant: "destructive",
        title: "Missing Data or Configuration",
        description: "Please input data and ensure production configuration (especially sample size) is set before computing control limits.",
      });
      return;
    }
    if (!chartType) { // Ensure a chart type is selected before computing
      toast({
        variant: "destructive",
        title: "Chart Type Not Selected",
        description: "Please select a chart type before computing control limits.",
      });
      return;
    }

    // If manual limits are enabled, validate them before setting productionConfig
    if (useManualLimitsLocal) {
      if (isNaN(manualUcl as number) || isNaN(manualCl as number) || isNaN(manualLcl as number)) {
        toast({
          variant: "destructive",
          title: "Invalid Manual Limits",
          description: "Please enter valid numbers for UCL, CL, and LCL.",
        });
        return;
      }
      if ((manualUcl as number) < (manualCl as number) || (manualLcl as number) > (manualCl as number)) {
        toast({
          variant: "destructive",
          title: "Illogical Manual Limits",
          description: "UCL must be greater than CL, and LCL must be less than CL.",
        });
        return;
      }
    }

    // IMPORTANT: First update productionConfig in DataContext with the current manual limits settings
    const updatedConfig = {
      ...productionConfig!, // Use ! as hasDataAndConfig ensures it's not null
      useManualLimits: useManualLimitsLocal,
      manualUcl: useManualLimitsLocal ? (manualUcl as number) : undefined,
      manualCl: useManualLimitsLocal ? (manualCl as number) : undefined,
      manualLcl: useManualLimitsLocal ? (manualLcl as number) : undefined,
    };
    setProductionConfig(updatedConfig); // Update the global state

    // Then, trigger the computation via DataContext, passing the *updated* config and overrides
    computeControlLimits(
      updatedConfig, // Pass the explicitly updated config
      useManualLimitsLocal, // This is the useManualOverride parameter
      manualUcl as number,
      manualCl as number,
      manualLcl as number
    );
    setHasUserComputedLimits(true); // Mark that user has explicitly computed limits

    toast({
        title: "Control Limits Calculation Initiated",
        description: "Attempting to calculate control limits. The results will appear below.",
    });
  };

  const viewChart = () => {
    if (!chartType) {
      toast({
        variant: "destructive",
        title: "Chart Type Not Selected",
        description: "Please select a chart type before viewing the chart.",
      });
      return;
    }

    // Always create an updated config reflecting the current state of manual limits
    const currentConfigForCompute = {
      ...productionConfig!,
      useManualLimits: useManualLimitsLocal,
      manualUcl: useManualLimitsLocal ? (manualUcl as number) : undefined,
      manualCl: useManualLimitsLocal ? (manualCl as number) : undefined,
      manualLcl: useManualLimitsLocal ? (manualLcl as number) : undefined,
    };

    // Update the global productionConfig state
    setProductionConfig(currentConfigForCompute);

    if (useManualLimitsLocal) {
      // Validate manual limits if enabled
      if (isNaN(manualUcl as number) || isNaN(manualCl as number) || isNaN(manualLcl as number)) {
        toast({
          variant: "destructive",
          title: "Invalid Manual Limits",
          description: "Please enter valid numbers for UCL, CL, and LCL to view the chart.",
        });
        return;
      }
      if ((manualUcl as number) < (manualCl as number) || (manualLcl as number) > (manualCl as number)) {
        toast({
          variant: "destructive",
          title: "Illogical Manual Limits",
          description: "UCL must be greater than CL, and LCL must be less than CL.",
        });
        return;
      }

      // Trigger the computation via DataContext, passing the *updated* config and explicit manual overrides
      computeControlLimits(
        currentConfigForCompute, // Pass the explicitly updated config
        true, // Explicitly tell DataContext to use manual mode
        manualUcl as number,
        manualCl as number,
        manualLcl as number
      );
      setHasUserComputedLimits(true); // Mark as computed for rendering the card
      toast({
        title: "Manual Limits Applied",
        description: "Chart will be generated with your specified control limits.",
      });
      // The useEffect will handle navigation once controlLimits are updated.
      return;
    }

    // If not using manual limits, ensure productionConfig reflects auto mode and compute
    computeControlLimits(currentConfigForCompute); // Pass the latest config for auto-compute
    setHasUserComputedLimits(true);
    // The useEffect will handle navigation
  };

  const formatNumber = (num: number | null | undefined) => {
    if (num === null || num === undefined || isNaN(num)) return "N/A";
    return num.toFixed(3);
  };

  const handleManualLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const numValue = value === '' ? '' : parseFloat(value);
    switch (name) {
      case 'ucl': setManualUcl(numValue); break;
      case 'cl': setManualCl(numValue); break;
      case 'lcl': setManualLcl(numValue); break;
      default: break;
    }
  };

  // Add this function above your return statement:
  const handleViewChartClick = () => {
    // Only navigate if controlLimits exist and have been computed
    if (controlLimits && hasUserComputedLimits && hasDataAndConfig) {
      navigate("/chart-visualization");
    } else {
      toast({
        variant: "destructive",
        title: "Control Limits Not Computed",
        description: "Please compute control limits before viewing the chart.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-blue-50 p-6">
      <h1 className="text-3xl font-bold mb-6 text-center">Chart Selection</h1>

      {!hasDataAndConfig ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center p-4">
              <p className="mb-4">No data or production configuration available.</p>
              <p className="mb-4">Please go to Data Input to add data and set production configuration (including sample size).</p>
              <Button onClick={() => navigate("/data-input")}>Go to Data Input</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="mb-6 bg-green-50 border-green-200">
            <CardHeader>
              <CardTitle>Select Chart Type</CardTitle>
              <CardDescription>Choose the type of control chart to generate</CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup
                value={chartType}
                onValueChange={(value) => {
                    setChartType(value as "xbar" | "r" | "c" | "p");
                    setControlLimits(null); // Clear previous limits when chart type changes
                    setHasUserComputedLimits(false); // Reset computed status
                    // If switching chart type, and manual limits are NOT active,
                    // auto-compute limits for the new chart type.
                    // If manual limits ARE active, user needs to re-click "Compute" or "View Chart"
                    if (!useManualLimitsLocal && hasDataAndConfig) {
                      const updatedConfig = { // Create a temporary config for auto-compute
                        ...productionConfig!,
                        useManualLimits: false, // Explicitly set to false for auto-compute
                        manualUcl: undefined,
                        manualCl: undefined,
                        manualLcl: undefined,
                      };
                      setProductionConfig(updatedConfig); // Update the global state
                      // Trigger computeControlLimits with the updated config for auto mode
                      computeControlLimits(updatedConfig);
                      setHasUserComputedLimits(true);
                    }
                }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="xbar" id="xbar" />
                  <Label htmlFor="xbar">X-bar Chart (Mean)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="r" id="r" />
                  <Label htmlFor="r">R Chart (Range)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="c" id="c" />
                  <Label htmlFor="c">C Chart (Count)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="p" id="p" />
                  <Label htmlFor="p">P Chart (Proportion)</Label>
                </div>
              </RadioGroup>

              {/* Manual Limits Toggle */}
              <div className="flex items-center space-x-2 mt-6 p-4 border rounded-md bg-blue-50/20">
                <Switch
                  id="manual-limits-toggle"
                  checked={useManualLimitsLocal}
                  onCheckedChange={(checked) => {
                    setUseManualLimitsLocal(checked);
                    setControlLimits(null); // Clear displayed limits when toggle changes
                    setHasUserComputedLimits(false); // Reset computed status
                    // Update productionConfig immediately when toggle changes
                    setProductionConfig({
                      ...productionConfig!, // Ensure productionConfig is not null
                      useManualLimits: checked,
                      // Clear manual values in context if switching off manual limits
                      manualUcl: checked ? (manualUcl as number || undefined) : undefined,
                      manualCl: checked ? (manualCl as number || undefined) : undefined,
                      manualLcl: checked ? (manualLcl as number || undefined) : undefined,
                    });
                  }}
                />
                <Label htmlFor="manual-limits-toggle">Use Manual Control Limits</Label>
              </div>

              {/* Manual Limit Input Fields */}
              {useManualLimitsLocal && (
                <div className="flex flex-col md:flex-row md:space-x-4 mt-4 p-4 border rounded-md bg-blue-50/10">
                  <div className="flex-1 flex flex-col space-y-1">
                    <Label htmlFor="ucl-manual">UCL (Upper Control Limit)</Label>
                    <Input
                      id="ucl-manual"
                      name="ucl"
                      type="number"
                      step="any"
                      placeholder="Enter UCL"
                      value={manualUcl}
                      onChange={handleManualLimitChange}
                      className="rounded-md"
                    />
                  </div>
                  <div className="flex-1 flex flex-col space-y-1">
                    <Label htmlFor="cl-manual">CL (Center Line)</Label>
                    <Input
                      id="cl-manual"
                      name="cl"
                      type="number"
                      step="any"
                      placeholder="Enter CL"
                      value={manualCl}
                      onChange={handleManualLimitChange}
                      className="rounded-md"
                    />
                  </div>
                  <div className="flex-1 flex flex-col space-y-1">
                    <Label htmlFor="lcl-manual">LCL (Lower Control Limit)</Label>
                    <Input
                      id="lcl-manual"
                      name="lcl"
                      type="number"
                      step="any"
                      placeholder="Enter LCL"
                      value={manualLcl}
                      onChange={handleManualLimitChange}
                      className="rounded-md"
                    />
                  </div>
                </div>
              )}

            </CardContent>
            <CardFooter className="flex justify-between">
              {/* Conditionally render Compute button */}
              {!useManualLimitsLocal && (
                <Button onClick={handleComputeLimitsClick} disabled={!chartType}>
                  Compute Control Limits
                </Button>
              )}
              {/* View Chart button always present, but its action changes based on useManualLimitsLocal */}
              <Button onClick={viewChart} disabled={!chartType}>
                View Chart
              </Button>
            </CardFooter>
          </Card>

          {/* Conditional rendering: Only show if controlLimits exist AND user has explicitly computed them */}
          {controlLimits && hasUserComputedLimits && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Calculated Control Limits</CardTitle>
                <CardDescription>Results for {chartType.toUpperCase()} chart</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div className="p-4 border rounded-md">
                    <h3 className="font-semibold text-red-600">UCL</h3>
                    <p className="text-2xl">{formatNumber(controlLimits.ucl)}</p>
                  </div>
                  <div className="p-4 border rounded-md">
                    <h3 className="font-semibold text-green-600">CL</h3>
                    <p className="text-2xl">{formatNumber(controlLimits.cl)}</p>
                  </div>
                  <div className="p-4 border rounded-md">
                    <h3 className="font-semibold text-red-600">LCL</h3>
                    <p className="text-2xl">{formatNumber(controlLimits.lcl)}</p>
                  </div>
                  <div className="p-4 border rounded-md bg-blue-50">
                    <h3 className="font-semibold text-blue-700">Estimated $\sigma$</h3>
                    <p className="text-2xl">{formatNumber(controlLimits.estimatedStdDev)}</p>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex justify-end">
                <Button onClick={handleViewChartClick}>
                  View Graph
                </Button>
              </CardFooter>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default ChartSelection;
