import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useData, DataPoint } from "@/contexts/DataContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";
import DataEntryForm from "@/components/DataEntryForm";
import { FiEdit2, FiTrash2 } from "react-icons/fi";

const DataInput = () => {
  const navigate = useNavigate();
  const { setData, data, productionConfig, setCurrentBatchData } = useData();
  const [manualData, setManualData] = useState<DataPoint[]>([]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<DataPoint[]>([]);
  const [activeTab, setActiveTab] = useState("quick-entry");
  const [isSaving, setIsSaving] = useState(false);
  const [tempManualData, setTempManualData] = useState<DataPoint[]>([]);

  useEffect(() => {
    if (productionConfig) {
      const defaultData: DataPoint = {
        subgroupId: "1",
        values: Array(productionConfig.sampleSize || 5).fill(0),
        date: new Date().toISOString().split('T')[0],
        productionNumber: `PN-${Math.floor(10000 + Math.random() * 90000)}`,
        variable: productionConfig.variable,
        productionType: productionConfig.productionType,
        parameter: productionConfig.parameter
      };
      setManualData([defaultData]);
    }
  }, [productionConfig]);

  useEffect(() => {
    const stored = localStorage.getItem("tempManualData");
    if (stored) setTempManualData(JSON.parse(stored));
  }, []);

  const addRow = () => {
    if (!productionConfig) return;
    
    const newSubgroupId = (manualData.length + 1).toString();
    const newDataPoint: DataPoint = {
      subgroupId: newSubgroupId,
      values: Array(productionConfig.sampleSize || 5).fill(0),
      date: new Date().toISOString().split('T')[0],
      productionNumber: `PN-${Math.floor(10000 + Math.random() * 90000)}`,
      variable: productionConfig.variable,
      productionType: productionConfig.productionType,
      parameter: productionConfig.parameter
    };
    
    setManualData([...manualData, newDataPoint]);
  };

  const removeRow = (index: number) => {
    if (manualData.length > 1) {
      const updatedData = [...manualData];
      updatedData.splice(index, 1);
      setManualData(updatedData);
    }
  };

  const updateValue = (rowIndex: number, colIndex: number, value: string) => {
    const numericValue = value === "" ? 0 : parseFloat(value);
    if (!isNaN(numericValue)) {
      const updatedData = [...manualData];
      updatedData[rowIndex].values[colIndex] = numericValue;
      setManualData(updatedData);
    }
  };

  const updateSubgroupId = (rowIndex: number, value: string) => {
    const updatedData = [...manualData];
    updatedData[rowIndex].subgroupId = value;
    setManualData(updatedData);
  };

  const updateProductionNumber = (rowIndex: number, value: string) => {
    const updatedData = [...manualData];
    updatedData[rowIndex].productionNumber = value;
    setManualData(updatedData);
  };

  const updateDate = (rowIndex: number, value: string) => {
    const updatedData = [...manualData];
    updatedData[rowIndex].date = value;
    setManualData(updatedData);
  };

  const updateField = (rowIndex: number, field: string, value: string) => {
    const updatedData = [...manualData];
    updatedData[rowIndex][field] = value;
    setManualData(updatedData);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setCsvFile(e.target.files[0]);
      parseCSV(e.target.files[0]);
    }
  };

  const parseCSV = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      try {
        const rows = text.split("\n");
        const headers = rows[0].split(",");
        const parsedData: DataPoint[] = [];

        for (let i = 1; i < rows.length; i++) {
          if (rows[i].trim() === "") continue;
          
          const values = rows[i].split(",");
          const subgroupId = values[0];
          const dataValues = values.slice(1).map(val => parseFloat(val.trim()));
          
          const validValues = dataValues.filter(val => !isNaN(val));
          
          if (validValues.length > 0) {
            parsedData.push({
              subgroupId,
              values: validValues,
              date: new Date().toISOString().split('T')[0],
              productionNumber: subgroupId,
              variable: productionConfig?.variable,
              productionType: productionConfig?.productionType,
              parameter: productionConfig?.parameter
            });
          }
        }

        setCsvData(parsedData);
        toast({
          title: "CSV Parsed Successfully",
          description: `Loaded ${parsedData.length} data points from CSV.`,
        });
      } catch (error) {
        console.error("Error parsing CSV:", error);
        toast({
          variant: "destructive",
          title: "Error Parsing CSV",
          description: "Please ensure your CSV is formatted correctly.",
        });
      }
    };
    reader.readAsText(file);
  };

  const saveData = async () => {
    setIsSaving(true);
    const dataToSave = activeTab === "manual" ? manualData : csvData;

    if (dataToSave.length === 0) {
      toast({
        variant: "destructive",
        title: "No Data Available",
        description: "Please enter some data before proceeding.",
      });
      setIsSaving(false);
      return;
    }

    // Only update tempManualData for manual tab
    if (activeTab === "manual") {
      const updated = [...tempManualData, ...manualData];
      setTempManualData(updated);
      localStorage.setItem("tempManualData", JSON.stringify(updated));
    }

    const enhancedData = dataToSave.map(point => ({
      ...point,
      variable: point.variable || productionConfig?.variable,
      productionType: point.productionType || productionConfig?.productionType,
      parameter: point.parameter || productionConfig?.parameter
    }));

    try {
      const response = await fetch("http://localhost:5000/api/data/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(enhancedData),
      });

      if (response.ok) {
        toast({
          title: "Data Saved",
          description: `${manualData.length} data points saved successfully.`,
        });
        setData([...data, ...manualData]);
      } else {
        const errorData = await response.json();
        toast({
          variant: "destructive",
          title: "Error Saving Data",
          description: errorData.message || "Something went wrong.",
        });
      }
    } catch (error) {
      console.error("Error saving data:", error);
      toast({
        variant: "destructive",
        title: "Network Error",
        description: "Could not connect to the server.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditQuickEntry = (index: number) => {
    const row = data[data.length - 1 - index];
    if (row) {
      setManualData([row]);
      setActiveTab("manual");
    }
  };

  const handleDeleteQuickEntry = (index: number) => {
    const updated = [...data];
    updated.splice(index, 1);
    setData(updated);
  };

  const handleEditManualEntry = (index: number) => {
    const row = tempManualData[index];
    if (row) {
      setManualData([row]);
      setActiveTab("manual");
    }
  };

  const handleDeleteManualEntry = (index: number) => {
    const updated = [...tempManualData];
    updated.splice(index, 1);
    setTempManualData(updated);
    localStorage.setItem("tempManualData", JSON.stringify(updated));
  };

  if (!productionConfig) {
    navigate("/startup-prompt");
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
            Data Input Center
          </h1>
          <p className="text-muted-foreground text-lg">Enter your production data with ease</p>
        </div>
        
        <div className="max-w-6xl mx-auto">
          <Tabs defaultValue="quick-entry" value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-8 bg-white shadow-lg border">
              <TabsTrigger value="quick-entry" className="text-base font-medium">Quick Entry</TabsTrigger>
              <TabsTrigger value="manual" className="text-base font-medium">Batch Manual Entry</TabsTrigger>
              <TabsTrigger value="csv" className="text-base font-medium">Upload CSV</TabsTrigger>
            </TabsList>

            <TabsContent value="quick-entry" className="space-y-6">
              <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
                <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-t-lg">
                  <CardTitle className="text-2xl">Quick Data Entry</CardTitle>
                  <CardDescription className="text-blue-100">
                    Enter individual production records quickly
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <DataEntryForm />
                </CardContent>
              </Card>
              
              {data.length > 0 && (
                <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="text-xl">Recent Data Entries</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead className="font-semibold">Production #</TableHead>
                            <TableHead className="font-semibold">Date</TableHead>
                            <TableHead className="font-semibold">Variable</TableHead>
                            <TableHead className="font-semibold">Production Type</TableHead>
                            <TableHead className="font-semibold">Parameter</TableHead>
                            <TableHead className="font-semibold">Values</TableHead>
                            <TableHead className="font-semibold">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.slice(-5).map((point, index) => (
                            <TableRow key={index} className="hover:bg-muted/30">
                              <TableCell className="font-medium">{point.productionNumber || point.subgroupId}</TableCell>
                              <TableCell>{point.date || "N/A"}</TableCell>
                              <TableCell>{point.variable || "N/A"}</TableCell>
                              <TableCell>{point.productionType || "N/A"}</TableCell>
                              <TableCell>{point.parameter || "N/A"}</TableCell>
                              <TableCell>{point.values.join(", ")}</TableCell>
                              <TableCell>
                                <button
                                  onClick={() => handleEditQuickEntry(index)}
                                  className="text-blue-600 hover:text-blue-800 mr-2"
                                  title="Edit"
                                >
                                  <FiEdit2 />
                                </button>
                                <button
                                  onClick={() => handleDeleteQuickEntry(index)}
                                  className="text-red-600 hover:text-red-800"
                                  title="Delete"
                                >
                                  <FiTrash2 />
                                </button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCurrentBatchData([/* the most recently entered quick entry data */]);
                        navigate("/chart-selection");
                      }}
                      className="shadow-md"
                    >
                      Continue to Chart Selection
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </TabsContent>
            
            
            <TabsContent value="manual" className="space-y-6">
              <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
                <CardHeader className="bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-t-lg">
                  <CardTitle className="text-2xl">Manual Batch Entry</CardTitle>
                  <CardDescription className="text-green-100">
                    Enter multiple data points in a structured table format
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {/* --- NEW: Display sample measure at the top --- */}
                  <div className="mb-4 text-lg font-semibold text-blue-700">
                    Sample measure: {productionConfig?.parameter ? productionConfig.parameter : "e.g. (starch content)"}
                  </div>
                  <div className="overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="font-semibold">Subgroup ID</TableHead>
                          <TableHead className="font-semibold">Production #</TableHead>
                          <TableHead className="font-semibold">Date</TableHead>
                          {/* --- Change Value 1, Value 2... to Sample 1, Sample 2... --- */}
                          {Array(productionConfig.sampleSize).fill(0).map((_, i) => (
                            <TableHead key={i} className="font-semibold">{`Sample ${i + 1}`}</TableHead>
                          ))}
                          <TableHead className="font-semibold">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {manualData.map((row, rowIndex) => (
                          <TableRow key={rowIndex} className="hover:bg-muted/30">
                            <TableCell>
                              <Input 
                                value={row.subgroupId}
                                onChange={(e) => updateSubgroupId(rowIndex, e.target.value)}
                                className="border-muted"
                              />
                            </TableCell>
                            <TableCell>
                              <Input 
                                value={row.productionNumber || ''}
                                onChange={(e) => updateProductionNumber(rowIndex, e.target.value)}
                                className="border-muted"
                              />
                            </TableCell>
                            <TableCell>
                              <Input 
                                type="date"
                                value={row.date || ''}
                                onChange={(e) => updateDate(rowIndex, e.target.value)}
                                className="border-muted"
                              />
                            </TableCell>
                            {row.values.map((value, colIndex) => (
                              <TableCell key={colIndex}>
                                <Input 
                                  type="number"
                                  value={value}
                                  onChange={(e) => updateValue(rowIndex, colIndex, e.target.value)}
                                  className="border-muted"
                                />
                              </TableCell>
                            ))}
                            <TableCell>
                              <Button 
                                variant="destructive" 
                                size="sm"
                                onClick={() => removeRow(rowIndex)}
                                disabled={manualData.length <= 1}
                                className="shadow-md"
                              >
                                Remove
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex gap-4 mt-6">
                    <Button onClick={addRow} className="shadow-md bg-green-600 hover:bg-green-700">
                      Add Row
                    </Button>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button 
                    onClick={saveData} 
                    className="shadow-md bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                    disabled={isSaving}
                  >
                    {isSaving ? "Saving..." : "Save & Continue"}
                  </Button>
                </CardFooter>
              </Card>

              {manualData.length > 0 && (
                <>
                  <div className="mt-8">
                    <h3 className="font-semibold mb-4 text-lg">Temporary Manual Data Preview</h3>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead className="font-semibold">Subgroup ID</TableHead>
                            <TableHead className="font-semibold">Production #</TableHead>
                            <TableHead className="font-semibold">Date</TableHead>
                            <TableHead className="font-semibold">Variable</TableHead>
                            <TableHead className="font-semibold">Production Type</TableHead>
                            <TableHead className="font-semibold">Parameter</TableHead>
                            <TableHead className="font-semibold">Values</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {manualData.map((row, idx) => (
                            <TableRow key={idx} className="hover:bg-muted/30">
                              <TableCell>{row.subgroupId}</TableCell>
                              <TableCell>{row.productionNumber}</TableCell>
                              <TableCell>{row.date}</TableCell>
                              <TableCell>{row.variable}</TableCell>
                              <TableCell>{row.productionType}</TableCell>
                              <TableCell>{row.parameter}</TableCell>
                              <TableCell>{row.values.join(", ")}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                  <div className="flex justify-end mt-4 gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCurrentBatchData(manualData); // <-- only the current batch
                        navigate("/chart-selection");
                      }}
                      className="shadow-md"
                    >
                      Continue to Chart Selection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        if (productionConfig) {
                          const defaultData: DataPoint = {
                            subgroupId: "1",
                            values: Array(productionConfig.sampleSize || 5).fill(0),
                            date: new Date().toISOString().split('T')[0],
                            productionNumber: `PN-${Math.floor(10000 + Math.random() * 90000)}`,
                            variable: productionConfig.variable,
                            productionType: productionConfig.productionType,
                            parameter: productionConfig.parameter
                          };
                          setManualData([defaultData]);
                        }
                      }}
                      className="shadow-md"
                    >
                      Start New Batch
                    </Button>
                  </div>
                </>
              )}
            </TabsContent>
            
            <TabsContent value="csv" className="space-y-6">
              <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
                <CardHeader className="bg-gradient-to-r from-purple-500 to-violet-500 text-white rounded-t-lg">
                  <CardTitle className="text-2xl">CSV File Upload</CardTitle>
                  <CardDescription className="text-purple-100">
                    Upload a CSV file with your data. First column should be the Subgroup ID, 
                    following columns should contain the measurements.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid w-full items-center gap-6">
                    <div className="flex flex-col space-y-2">
                      <Label htmlFor="csvFile" className="text-base font-medium">Upload CSV File</Label>
                      <Input 
                        id="csvFile" 
                        type="file" 
                        accept=".csv" 
                        onChange={handleFileChange}
                        className="border-muted file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </div>
                    
                    {csvData.length > 0 && (
                      <div className="mt-6">
                        <h3 className="font-semibold mb-4 text-lg">Preview (showing first 5 rows):</h3>
                        <div className="overflow-x-auto rounded-lg border">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead className="font-semibold">Subgroup ID</TableHead>
                                <TableHead className="font-semibold">Production #</TableHead>
                                <TableHead className="font-semibold">Date</TableHead>
                                <TableHead className="font-semibold">Variable</TableHead>
                                <TableHead className="font-semibold">Production Type</TableHead>
                                <TableHead className="font-semibold">Parameter</TableHead>
                                {Array.from({ length: Math.max(...csvData.slice(0, 5).map(d => d.values.length)) }).map((_, i) => (
                                  <TableHead key={i} className="font-semibold">Value {i + 1}</TableHead>
                                ))}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {csvData.slice(0, 5).map((row, rowIndex) => (
                                <TableRow key={rowIndex} className="hover:bg-muted/30">
                                  <TableCell className="font-medium">{row.subgroupId}</TableCell>
                                  <TableCell>{row.productionNumber}</TableCell>
                                  <TableCell>{row.date}</TableCell>
                                  <TableCell>{row.variable}</TableCell>
                                  <TableCell>{row.productionType}</TableCell>
                                  <TableCell>{row.parameter}</TableCell>
                                  {row.values.map((value, colIndex) => (
                                    <TableCell key={colIndex}>{value}</TableCell>
                                  ))}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                        <p className="text-sm text-muted-foreground mt-3">
                          {csvData.length > 5 && `Showing 5 of ${csvData.length} rows.`}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
                <CardFooter>
                  <Button 
                    onClick={saveData} 
                    disabled={csvData.length === 0 || isSaving}
                    className="shadow-md bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700"
                  >
                    {isSaving ? "Saving..." : "Save & Continue"}
                  </Button>
                </CardFooter>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default DataInput;