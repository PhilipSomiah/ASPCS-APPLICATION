import { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Download, Pencil, Trash } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Papa from "papaparse";
import { useData } from "@/contexts/DataContext"; // Ensure useData is imported
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/ui/use-toast"; // Import toast

interface DataPoint {
  _id: string;
  subgroupId: string;
  values: number[];
  date: string;
  productionNumber: string;
  variable: string;
  productionType: string;
  parameter: string;
  createdAt: string;
}

const PRODUCTION_VARIABLES = [
  "Raw Material", "Packaging Type", "Machine Type", "Processing Steps",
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
  "Processing Steps": [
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
    { name: "Voltage", unit: "V" },
    { name: "Current", unit: "A" },
    { name: "Torque", unit: "Nm" },
    { name: "Wear Rate", unit: "mm/year" },
  ],
  "Processing Steps": [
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

const ViewData = () => {
  // Destructure setProductionConfig from useData()
  const { setData, setProductionConfig } = useData();
  const [allData, setAllData] = useState<DataPoint[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [editItem, setEditItem] = useState<DataPoint | null>(null);
  const [editedValues, setEditedValues] = useState<{ [key: string]: string }>({});
  const navigate = useNavigate();

  const itemsPerPage = 10;

  useEffect(() => {
    const fetchData = async () => {
      const res = await fetch("http://localhost:5000/api/data/all");
      const json = await res.json();
      setAllData(json);
    };
    fetchData();
  }, []);

  const [selectedVariable, setSelectedVariable] = useState<string>("");
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedParameter, setSelectedParameter] = useState<string>("");

  const filteredData = allData.filter((point) =>
    (selectedVariable === "" || point.variable === selectedVariable) &&
    (selectedType === "" || point.productionType === selectedType) &&
    (selectedParameter === "" || point.parameter === selectedParameter) &&
    (
      point.productionNumber.toLowerCase().includes(search.toLowerCase()) ||
      point.variable.toLowerCase().includes(search.toLowerCase()) ||
      point.parameter.toLowerCase().includes(search.toLowerCase()) ||
      point.productionType.toLowerCase().includes(search.toLowerCase())
    )
  );

  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const exportPDF = () => {
    const doc = new jsPDF();
    autoTable(doc, {
      head: [[
        "Subgroup ID",
        "Date",
        "Production #",
        "Variable",
        "Type",
        "Parameter",
        "Values",
      ]],
      body: allData.map((d) => [
        d.subgroupId,
        d.date,
        d.productionNumber,
        d.variable,
        d.productionType,
        d.parameter,
        d.values.join(", "),
      ]),
    });
    doc.save("production_data.pdf");
  };

  const exportCSV = () => {
    const csv = Papa.unparse(
      allData.map(d => ({
        "Subgroup ID": d.subgroupId,
        "Date": d.date,
        "Production #": d.productionNumber,
        "Variable": d.variable,
        "Type": d.productionType,
        "Parameter": d.parameter,
        "Values": d.values.join(", "),
      }))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "production_data.csv");
    link.click();
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:5000/api/data/delete/${id}`, { method: "DELETE" });
      if (res.ok) {
        setAllData((prev) => prev.filter((d) => d._id !== id));
      } else {
        toast({
          variant: "destructive",
          title: "Deletion Failed",
          description: "Could not delete data point. Please try again.",
        });
      }
    } catch (error) {
      console.error("Error deleting from server:", error);
      toast({
        variant: "destructive",
        title: "Network Error",
        description: "Failed to connect to the server for deletion.",
      });
    }
  };

  const handleEditClick = (item: DataPoint) => {
    setEditItem(item);
    setEditedValues({
      variable: item.variable,
      parameter: item.parameter,
    });
  };

  const handleSave = async () => {
    if (!editItem) return;
    try {
      const res = await fetch(`http://localhost:5000/api/data/update/${editItem._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editItem,
          variable: editedValues.variable,
          parameter: editedValues.parameter,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setAllData((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
        setEditItem(null);
        setEditedValues({});
        toast({
          title: "Update Successful",
          description: "Data point updated successfully.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Update Failed",
          description: "Could not update data point. Please try again.",
        });
      }
    } catch (error) {
      console.error("Error updating on server:", error);
      toast({
        variant: "destructive",
        title: "Network Error",
        description: "Failed to connect to the server for update.",
      });
    }
  };

  // Corrected handleGenerateChart function
  const handleGenerateChart = () => {
    if (!selectedVariable || !selectedType || !selectedParameter) {
      toast({
        variant: "destructive",
        title: "Selection Required",
        description: "Please select a Production Variable, Type, and Parameter before generating a chart.",
      });
      return;
    }

    if (filteredData.length === 0) {
      toast({
        variant: "destructive",
        title: "No Data for Selection",
        description: "No data points match your current filter selection. Please adjust filters or input more data.",
      });
      return;
    }

    // Determine sampleSize from the first data point in filteredData
    // Ensure filteredData[0] and filteredData[0].values exist
    const sampleSize = filteredData[0]?.values?.length || 0;

    if (sampleSize === 0) {
      toast({
        variant: "destructive",
        title: "Invalid Sample Size",
        description: "Selected data has a sample size of 0. Please ensure data points have values.",
      });
      return;
    }

    // Find the selected parameter object to get the unit
    const paramObj = (PRODUCTION_PARAMETERS[selectedVariable] || []).find(
      p => p.name === selectedParameter
    );
    const parameterUnit = paramObj ? paramObj.unit : "";

    // Set production configuration in DataContext
    setProductionConfig({
      variable: selectedVariable,
      productionType: selectedType,
      parameter: selectedParameter,
      sampleSize: sampleSize,
    });

    setData(filteredData); // Set the filtered data to context for chart visualization
    navigate("/chart-selection"); // Navigate to chart selection page
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Saved Production Data</h1>
      <div className="flex flex-col sm:flex-row sm:justify-between gap-4 mb-4">
        <Input
          type="text"
          placeholder="Search by production #, variable, Type, or parameter"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-1/2"
        />
        <div className="flex gap-2">
          <select
            value={selectedVariable}
            onChange={e => {
              setSelectedVariable(e.target.value);
              setSelectedType("");
              setSelectedParameter("");
            }}
            className="border rounded px-2 py-1"
          >
            <option value="">Select Variable</option>
            {PRODUCTION_VARIABLES.map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            className="border rounded px-2 py-1"
            disabled={!selectedVariable}
          >
            <option value="">Select Type</option>
            {(PRODUCTION_TYPES[selectedVariable] || []).map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          <select
            value={selectedParameter}
            onChange={e => setSelectedParameter(e.target.value)}
            className="border rounded px-2 py-1"
            disabled={!selectedVariable}
          >
            <option value="">Select Parameter</option>
            {(PRODUCTION_PARAMETERS[selectedVariable] || []).map(param => (
              <option key={param.name} value={param.name}>
                {param.name} ({param.unit})
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCSV}>
            <Download className="mr-2 h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" onClick={exportPDF}>
            <Download className="mr-2 h-4 w-4" /> PDF
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted">
              <TableHead>Subgroup ID</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Production #</TableHead>
              <TableHead>Variable</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Parameter</TableHead>
              <TableHead>Values</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedData.map((point) => (
              <TableRow key={point._id}>
                <TableCell>{point.subgroupId}</TableCell>
                <TableCell>{point.date}</TableCell>
                <TableCell>{point.productionNumber}</TableCell>
                <TableCell>
                  {editItem?._id === point._id ? (
                    <Input
                      value={editedValues.variable || ""}
                      onChange={(e) =>
                        setEditedValues((prev) => ({ ...prev, variable: e.target.value }))
                      }
                    />
                  ) : (
                    point.variable
                  )}
                </TableCell>
                <TableCell>{point.productionType}</TableCell>
                <TableCell>
                  {editItem?._id === point._id ? (
                    <Input
                      value={editedValues.parameter || ""}
                      onChange={(e) =>
                        setEditedValues((prev) => ({ ...prev, parameter: e.target.value }))
                      }
                    />
                  ) : (
                    point.parameter
                  )}
                </TableCell>
                <TableCell>{point.values.join(", ")}</TableCell>
                <TableCell className="flex gap-2">
                  {editItem?._id === point._id ? (
                    <Button size="sm" variant="default" onClick={handleSave}>Save</Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => handleEditClick(point)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDelete(point._id)}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex justify-between items-center mt-4">
        <span className="text-sm">
          Showing {Math.min((currentPage - 1) * itemsPerPage + 1, filteredData.length)} to{" "}
          {Math.min(currentPage * itemsPerPage, filteredData.length)} of {filteredData.length} entries
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((prev) => prev - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((prev) => prev + 1)}
          >
            Next
          </Button>
        </div>
      </div>
      <div className="flex justify-end mt-4 gap-2">
        <Button
          variant="default"
          disabled={
            filteredData.length === 0 ||
            !selectedType ||
            !selectedParameter
          }
          onClick={handleGenerateChart}
        >
          Generate Chart
        </Button>
      </div>
      <div>
        <p>
          Parameter Monitored: {selectedParameter}
          {/* If you want to show the unit, you can find it from PRODUCTION_PARAMETERS */}
          {selectedParameter && selectedVariable && (
            (() => {
              const paramObj = (PRODUCTION_PARAMETERS[selectedVariable] || []).find(
                p => p.name === selectedParameter
              );
              return paramObj && paramObj.unit ? ` (${paramObj.unit})` : "";
            })()
          )}
        </p>
      </div>
    </div>
  );
};

export default ViewData;
