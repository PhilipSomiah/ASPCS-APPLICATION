import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData, DataPoint } from "@/contexts/DataContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { format } from "date-fns";

const DataEntryForm = () => {
  const navigate = useNavigate();
  const { productionConfig, addDataPoint } = useData();

  const [values, setValues] = useState<number[]>(
    Array(productionConfig?.sampleSize || 5).fill(0)
  );
  const [date, setDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [productionNumber, setProductionNumber] = useState<string>(
    `PN-${Math.floor(10000 + Math.random() * 90000)}`
  );

  const updateValue = (index: number, value: string) => {
    const numericValue = value === "" ? 0 : parseFloat(value);
    if (!isNaN(numericValue)) {
      const newValues = [...values];
      newValues[index] = numericValue;
      setValues(newValues);
    }
  };

  const handleSubmit = async () => {
    if (!productionConfig) {
      toast({
        variant: "destructive",
        title: "Configuration Error",
        description: "Please complete the initial configuration first.",
      });
      navigate("/");
      return;
    }

    const hasInvalidValues = values.some((val) => isNaN(val));
    if (hasInvalidValues) {
      toast({
        variant: "destructive",
        title: "Invalid Data",
        description: "All measurements must be valid numbers.",
      });
      return;
    }

    const dataPoint: DataPoint = {
      subgroupId: productionNumber,
      values: values,
      date: date,
      productionNumber: productionNumber,
      variable: productionConfig.variable,
      productionType: productionConfig.productionType,
      parameter: productionConfig.parameter,
    };

    // Save locally
    addDataPoint(dataPoint);

    // Send to backend
    try {
      const response = await fetch("http://localhost:5000/api/data/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify([dataPoint]), // Send as an array
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to save data");
      }

      toast({
        title: "Data Saved",
        description: `Added new data point for ${productionNumber}.`,
      });

      // Reset input fields
      setValues(Array(productionConfig.sampleSize).fill(0));
      setProductionNumber(`PN-${Math.floor(10000 + Math.random() * 90000)}`);
    } catch (error) {
      console.error("Save failed:", error);
      toast({
        variant: "destructive",
        title: "Error Saving Data",
        description: (error as Error).message,
      });
    }
  };

  if (!productionConfig) {
    navigate("/");
    return null;
  }

  // Group sample inputs in pairs
  const samplePairs = [];
  for (let i = 0; i < values.length; i += 2) {
    samplePairs.push(values.slice(i, i + 2));
  }

  return (
    <div className="space-y-6">
      {/* Production Info */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg border border-blue-200">
        <h3 className="text-lg font-semibold text-blue-900 mb-4">Production Information</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="productionNumber" className="text-base font-medium text-blue-800">
              Production Number
            </Label>
            <Input
              id="productionNumber"
              value={productionNumber}
              onChange={(e) => setProductionNumber(e.target.value)}
              className="border-blue-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
              placeholder="Enter production number"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date" className="text-base font-medium text-blue-800">
              Production Date
            </Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border-blue-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Sample Inputs */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-lg border border-green-200">
        <h3 className="text-lg font-semibold text-green-900 mb-2">
          Sample Measurements ({productionConfig.parameter})
        </h3>

        <div className="space-y-3">
          {samplePairs.map((pair, pairIndex) => (
            <div key={pairIndex} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pair.map((value, indexInPair) => {
                const actualIndex = pairIndex * 2 + indexInPair;
                return (
                  <div key={actualIndex} className="space-y-2">
                    <Label
                      htmlFor={`sample-${actualIndex}`}
                      className="text-sm font-medium text-green-800"
                    >
                      Sample {actualIndex + 1}
                    </Label>
                    <Input
                      id={`sample-${actualIndex}`}
                      type="number"
                      value={value}
                      onChange={(e) => updateValue(actualIndex, e.target.value)}
                      placeholder={`Sample ${actualIndex + 1} value`}
                      className="border-green-300 focus:border-green-500 focus:ring-green-500 bg-white"
                      step="0.01"
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 pt-4">
        <Button
          variant="outline"
          onClick={() => navigate("/chart-visualization")}
          className="shadow-md border-blue-300 text-blue-700 hover:bg-blue-50"
        >
          View Current Charts
        </Button>
        <Button
          onClick={handleSubmit}
          className="shadow-md bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
        >
          Save Data Point
        </Button>
      </div>
    </div>
  );
};

export default DataEntryForm;
