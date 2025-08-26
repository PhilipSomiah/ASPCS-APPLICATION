// src/components/StartupPrompt.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";
import { Switch } from "@/components/ui/switch"; // Import Switch for the toggle

const PRODUCTION_VARIABLES = [
  "Raw Material",
  "Packaging Type",
  "Machine Type",
  "Processing Steps", // Changed from "Process Line"
];

const PRODUCTION_TYPES: Record<string, string[]> = {
  "Raw Material": [
    "Rice", "Maize", "Yam", "Cassava", "Sorghum", "Millet", "Wheat", "Barley",
    "Soybean", "Beans", "Groundnut", "Cocoa", "Palm Kernel", "Sesame", "Cottonseed", "Sugarcane",
    "Potato", "Sweet Potato", "Corn", "Oats"
  ],
  "Packaging Type": [
    "Bag", "Box", "Bottle", "Pouch", "Can", "Drum", "Carton", "Sachet",
    "Crate", "Tin", "Jar", "Tube", "Tray", "Barrel", "Envelope", "Wrapper",
    "Cup", "Blister Pack", "Ampoule", "Vial"
  ],
  "Machine Type": [
    "Extruder", "Dryer", "Mixer", "Conveyor", "Filler", "Sealer", "Labeler", "Cutter",
    "Blender", "Crusher", "Granulator", "Sifter", "Packer", "Weigher", "Sterilizer", "Pasteurizer",
    "Homogenizer", "Pump", "Sorter", "Washer"
  ],
  "Processing Steps": [ // Changed key from "Process Line" to "Processing Steps"
    "Roasting", "Milling", "Drying", "Fermentation", "Mixing", "Grinding", "Extrusion", "Baking",
    "Cooling", "Packaging", "Filtering", "Distillation", "Crystallization", "Evaporation", "Pasteurization"
  ],
};

const PRODUCTION_PARAMETERS: Record<string, { name: string; unit: string }[]> = {
  "Raw Material": [
    { name: "Moisture", unit: "%" },
    { name: "Temperature", unit: "°C" },
    { name: "Color", unit: "-" },
    { name: "pH", unit: "pH" },
    { name: "Density", unit: "g/cm³" },
    { name: "Impurity", unit: "%" },
    { name: "Ash Content", unit: "%" },
    { name: "Oil Content", unit: "%" },
    { name: "Fiber Content", unit: "%" },
    { name: "Contaminant Level", unit: "ppm" },
    { name: "Protein Content", unit: "%" },
    { name: "Starch Content", unit: "%" },
    { name: "Fat Content", unit: "%" },
    { name: "Acidity", unit: "pH" },
    { name: "Bulk Density", unit: "kg/m³" },
  ],
  "Packaging Type": [
    { name: "Size", unit: "cm" },
    { name: "Thickness", unit: "mm" },
    { name: "Durability", unit: "%" },
    { name: "Seal Strength", unit: "N" },
    { name: "Weight", unit: "g" },
    { name: "Tear Resistance", unit: "N" },
    { name: "Opacity", unit: "%" },
    { name: "Print Quality", unit: "grade" },
    { name: "Waterproof", unit: "%" },
    { name: "Elasticity", unit: "%" },
    { name: "Transparency", unit: "%" },
    { name: "Rigidity", unit: "N" },
    { name: "Surface Finish", unit: "grade" },
    { name: "Adhesion", unit: "N" },
    { name: "UV Resistance", unit: "%" },
  ],
  "Machine Type": [
    { name: "Speed", unit: "rpm" },
    { name: "Temperature", unit: "°C" },
    { name: "Pressure", unit: "bar" },
    { name: "Efficiency", unit: "%" },
    { name: "Downtime", unit: "min/day" },
    { name: "Power Consumption", unit: "kWh" },
    { name: "Noise Level", unit: "dB" },
    { name: "Cycle Time", unit: "s" },
    { name: "Vibration", unit: "mm/s" },
    { name: "Lubrication", unit: "ml/h" },
    { name: "Load", unit: "kg" },
    { name: "Voltage", unit: "V", },
    { name: "Current", unit: "A" },
    { name: "Torque", unit: "Nm" },
    { name: "Wear Rate", unit: "mm/year" },
  ],
  "Process  steps": [ // This key remains "Process Line" as PRODUCTION_PARAMETERS is based on the variable name, not the display name
    { name: "Viscosity", unit: "cP" },
    { name: "Texture", unit: "-" },
    { name: "Size", unit: "cm" },
    { name: "Odor", unit: "-" },
    { name: "Yield", unit: "%" },
    { name: "Flow Rate", unit: "L/min" },
    { name: "Residue", unit: "%" },
    { name: "Processing Time", unit: "min" },
    { name: "Foaming Level", unit: "%" },
    { name: "Clarity", unit: "%" },
    { name: "Conductivity", unit: "µS/cm" },
    { name: "pH", unit: "pH" },
    { name: "Temperature", unit: "°C" },
    { name: "Color", unit: "-" },
    { name: "Density", unit: "g/cm³" },
  ],
};

const UNIT_OPTIONS = [
  "-", "%", "°C", "g/cm³", "pH", "cm", "mm", "N", "rpm", "bar", "kWh", "dB", "s", "L/min", "min", "ppm", "grade"
];

const StartupPrompt = () => {
  const navigate = useNavigate();
  const { setProductionConfig } = useData();

  const [variable, setVariable] = useState("");
  const [productionType, setProductionType] = useState("");
  const [customProductionType, setCustomProductionType] = useState("");
  const [selectedParam, setSelectedParam] = useState("");
  const [sampleSize, setSampleSize] = useState(5);
  const [customParam, setCustomParam] = useState("");
  const [customUnit, setCustomUnit] = useState("-");
  const [customParams, setCustomParams] = useState<{ name: string; unit: string }[]>([]);

  // New states for manual control limits (local to this component)
  const [useManualLimitsLocal, setUseManualLimitsLocal] = useState(false);
  const [manualUcl, setManualUcl] = useState<number | ''>('');
  const [manualCl, setManualCl] = useState<number | ''>('');
  const [manualLcl, setManualLcl] = useState<number | ''>('');


  const availableParams = variable
    ? [...(PRODUCTION_PARAMETERS[variable] || PRODUCTION_PARAMETERS["Process Line"] || []), ...customParams] // Adjusted to check "Process Line" for parameters
    : [];

  const availableTypes = variable ? PRODUCTION_TYPES[variable] || [] : [];

  const addCustomParam = () => {
    if (!customParam.trim()) return;

    const exists = availableParams.find(
      (p) => p.name.toLowerCase() === customParam.toLowerCase()
    );
    if (exists) {
      toast({
        variant: "destructive",
        title: "Duplicate Parameter",
        description: "This parameter already exists.",
      });
      return;
    }

    const newParam = { name: customParam, unit: customUnit };
    setCustomParams((prev) => [...prev, newParam]);
    setCustomParam("");
    setCustomUnit("-");
  };

  const handleSubmit = () => {
    const finalProductionType = customProductionType.trim() || productionType;
    if (!variable || !finalProductionType || !selectedParam || sampleSize < 1) {
      toast({
        variant: "destructive",
        title: "Incomplete Configuration",
        description: "Please select variable, production type, one parameter, and a valid sample size.",
      });
      return;
    }

    // Validate manual limits if enabled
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

    setProductionConfig({
      variable,
      productionType: finalProductionType,
      parameter: selectedParam,
      sampleSize,
      // New: Pass manual limits configuration to DataContext
      useManualLimits: useManualLimitsLocal,
      manualUcl: useManualLimitsLocal ? (manualUcl as number) : undefined, // Only pass if manual limits are used
      manualCl: useManualLimitsLocal ? (manualCl as number) : undefined,   // Only pass if manual limits are used
      manualLcl: useManualLimitsLocal ? (manualLcl as number) : undefined, // Only pass if manual limits are used
    });

    toast({
      title: "Configuration Saved",
      description: `Monitoring ${selectedParam} of ${variable} (${finalProductionType}) with sample size ${sampleSize}.`,
    });

    navigate("/data-input");
  };

  return (
    <div className="relative w-full min-h-screen">
      {/* Background with image */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/Images/backGimage.jpg')" }}
      />
      {/* Optional: Add a subtle overlay if the image is too bright, adjust opacity as needed */}
      <div className="absolute inset-0 bg-black bg-opacity-20" /> {/* Adjusted opacity for a subtle overlay */}

      <div className="relative z-10 flex items-center justify-center min-h-screen px-4 py-8">
        {/* Card with sea blue background and transparency */}
        <Card className="w-full max-w-2xl bg-cyan-300/70 backdrop-blur-md">
          <CardHeader className="text-center">
            <CardTitle>Initial Configuration</CardTitle>
            <CardDescription>
              Configure your production variable and one parameter.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Production Variable</Label>
              <Select
                value={variable}
                onValueChange={(v) => {
                  setVariable(v);
                  setProductionType("");
                  setCustomProductionType("");
                  setSelectedParam("");
                  setCustomParams([]);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select variable" />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCTION_VARIABLES.map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {variable && (
              <>
                <div className="space-y-2">
                  <Label>Production Type</Label>
                  <Select
                    value={productionType}
                    onValueChange={setProductionType}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${variable.toLowerCase()} type`} />
                    </SelectTrigger>
                    <SelectContent>
                      {availableTypes.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2 mt-2">
                    <Input
                      placeholder={`Or enter custom ${variable.toLowerCase()} type`}
                      value={customProductionType}
                      onChange={e => setCustomProductionType(e.target.value)}
                    />
                    <span className="text-xs text-muted-foreground">(optional)</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Parameter</Label>
                  <Select
                    value={selectedParam}
                    onValueChange={setSelectedParam}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select one parameter" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableParams.map(({ name, unit }) => (
                        <SelectItem key={name} value={name}>
                          {name} ({unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label>Add Custom Parameter</Label>
                    <Input
                      placeholder="Parameter name"
                      value={customParam}
                      onChange={(e) => setCustomParam(e.target.value)}
                    />
                  </div>
                  <div className="w-24 space-y-1">
                    <Label>Unit</Label>
                    <Select value={customUnit} onValueChange={setCustomUnit}>
                      <SelectTrigger>
                        <SelectValue placeholder="Unit" />
                      </SelectTrigger>
                      <SelectContent>
                        {UNIT_OPTIONS.map((unit) => (
                          <SelectItem key={unit} value={unit}>
                            {unit}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={addCustomParam}>Add</Button>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Sample Size</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={sampleSize}
                onChange={(e) => setSampleSize(parseInt(e.target.value) || 1)}
              />
              <p className="text-xs text-muted-foreground">
                Number of observations per subgroup.
              </p>
            </div>

            {/* New: Manual Limits Toggle */}
            <div className="flex items-center space-x-2 mt-6 p-4 border rounded-md bg-blue-50/20">
              <Switch
                id="manual-limits-toggle"
                checked={useManualLimitsLocal}
                onCheckedChange={setUseManualLimitsLocal}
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
                    onChange={(e) => setManualUcl(e.target.value === '' ? '' : parseFloat(e.target.value))}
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
                    onChange={(e) => setManualCl(e.target.value === '' ? '' : parseFloat(e.target.value))}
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
                    onChange={(e) => setManualLcl(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="rounded-md"
                  />
                </div>
              </div>
            )}

          </CardContent>
          <CardFooter>
            <Button className="w-full" onClick={handleSubmit}>
              Continue to Data Entry
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

export default StartupPrompt;
