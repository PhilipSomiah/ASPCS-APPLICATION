// src/components/ChartSelection.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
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

  const hasDataAndConfig = data && data.length > 0 && productionConfig && productionConfig.sampleSize > 0;
  const [hasUserComputedLimits, setHasUserComputedLimits] = useState(false);

  const [useManualLimitsLocal, setUseManualLimitsLocal] = useState(productionConfig?.useManualLimits || false);
  const [manualUcl, setManualUcl] = useState<number | ''>(productionConfig?.manualUcl ?? '');
  const [manualCl, setManualCl] = useState<number | ''>(productionConfig?.manualCl ?? '');
  const [manualLcl, setManualLcl] = useState<number | ''>(productionConfig?.manualLcl ?? '');

  useEffect(() => {
    if (!hasDataAndConfig) {
      setControlLimits(null);
      setHasUserComputedLimits(false);
      setUseManualLimitsLocal(false);
      setManualUcl('');
      setManualCl('');
      setManualLcl('');
    } else {
      setUseManualLimitsLocal(productionConfig?.useManualLimits || false);
      setManualUcl(productionConfig?.manualUcl ?? '');
      setManualCl(productionConfig?.manualCl ?? '');
      setManualLcl(productionConfig?.manualLcl ?? '');
    }
  }, [hasDataAndConfig, setControlLimits, productionConfig]);

  const handleComputeLimitsClick = () => {
    if (!hasDataAndConfig) {
      toast({
        variant: "destructive",
        title: "Missing Data or Configuration",
        description: "Please input data and ensure production configuration (especially sample size) is set before computing control limits.",
      });
      return;
    }
    if (!chartType) {
      toast({
        variant: "destructive",
        title: "Chart Type Not Selected",
        description: "Please select a chart type before computing control limits.",
      });
      return;
    }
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
    const updatedConfig = {
      ...productionConfig!,
      useManualLimits: useManualLimitsLocal,
      manualUcl: useManualLimitsLocal ? (manualUcl as number) : undefined,
      manualCl: useManualLimitsLocal ? (manualCl as number) : undefined,
      manualLcl: useManualLimitsLocal ? (manualLcl as number) : undefined,
    };
    setProductionConfig(updatedConfig);
    computeControlLimits(
      updatedConfig,
      useManualLimitsLocal,
      manualUcl as number,
      manualCl as number,
      manualLcl as number
    );
    setHasUserComputedLimits(true);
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
    const currentConfigForCompute = {
      ...productionConfig!,
      useManualLimits: useManualLimitsLocal,
      manualUcl: useManualLimitsLocal ? (manualUcl as number) : undefined,
      manualCl: useManualLimitsLocal ? (manualCl as number) : undefined,
      manualLcl: useManualLimitsLocal ? (manualLcl as number) : undefined,
    };
    setProductionConfig(currentConfigForCompute);

    if (useManualLimitsLocal) {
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
      computeControlLimits(
        currentConfigForCompute,
        true,
        manualUcl as number,
        manualCl as number,
        manualLcl as number
      );
      setHasUserComputedLimits(true);
      toast({
        title: "Manual Limits Applied",
        description: "Chart will be generated with your specified control limits.",
      });
      return;
    }
    computeControlLimits(currentConfigForCompute);
    setHasUserComputedLimits(true);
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

  const handleViewChartClick = () => {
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
                  setControlLimits(null);
                  setHasUserComputedLimits(false);
                  if (!useManualLimitsLocal && hasDataAndConfig) {
                    const updatedConfig = {
                      ...productionConfig!,
                      useManualLimits: false,
                      manualUcl: undefined,
                      manualCl: undefined,
                      manualLcl: undefined,
                    };
                    setProductionConfig(updatedConfig);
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

              <div className="flex items-center space-x-2 mt-6 p-4 border rounded-md bg-blue-50/20">
                <Switch
                  id="manual-limits-toggle"
                  checked={useManualLimitsLocal}
                  onCheckedChange={(checked) => {
                    setUseManualLimitsLocal(checked);
                    setControlLimits(null);
                    setHasUserComputedLimits(false);
                    setProductionConfig({
                      ...productionConfig!,
                      useManualLimits: checked,
                      manualUcl: checked ? (manualUcl as number || undefined) : undefined,
                      manualCl: checked ? (manualCl as number || undefined) : undefined,
                      manualLcl: checked ? (manualLcl as number || undefined) : undefined,
                    });
                  }}
                />
                <Label htmlFor="manual-limits-toggle">Use Manual Control Limits</Label>
              </div>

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
              {!useManualLimitsLocal && (
                <Button onClick={handleComputeLimitsClick} disabled={!chartType}>
                  Compute Control Limits
                </Button>
              )}
              <Button onClick={viewChart} disabled={!chartType}>
                View Chart
              </Button>
            </CardFooter>
          </Card>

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
                    <h3 className="font-semibold text-blue-700">Estimated σ</h3>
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
