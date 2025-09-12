import { useMemo, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useData, isOutOfControl } from "@/contexts/DataContext"; 
import { calculateMean, calculateRange } from "@/utils/chartCalculations"; 
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import html2canvas from "html2canvas";
import jsPDF from "jspdf"; // For PDF export
import { saveAs } from "file-saver"; // Already imported for chart download
import { useEffect } from "react";


const ChartVisualization = () => {
  const navigate = useNavigate();
  const { data, chartType, controlLimits, productionConfig } = useData();
  const [chatInput, setChatInput] = useState("");
  const [chatResponse, setChatResponse] = useState("");
  const [report, setReport] = useState("");

  const chartRef = useRef<HTMLDivElement>(null);

  const isDataAvailable = data && data.length > 0 && controlLimits;

  // Chart data with productionNumber included
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.map(point => ({
      subgroupId: point.subgroupId,
      date: point.date,
      productionNumber: point.productionNumber,
      value:
        chartType === "xbar"
          ? calculateMean(point.values)
          : chartType === "r"
            ? calculateRange(point.values)
            : point.values[0],
      outOfControl: controlLimits
        ? isOutOfControl(
            chartType === "xbar"
              ? calculateMean(point.values)
              : chartType === "r"
                ? calculateRange(point.values)
                : point.values[0],
            controlLimits
          )
        : false,
    }));
  }, [data, chartType, controlLimits]);

  const getChartTitle = () => {
    switch (chartType) {
      case "xbar": return "X-bar Chart (Mean)";
      case "r": return "R Chart (Range)";
      case "c": return "C Chart (Count)";
      case "p": return "P Chart (Proportion)";
      default: return "Control Chart";
    }
  };

  const getChartExplanation = () => {
    switch (chartType) {
      case "xbar":
        return "The X-bar Chart displays the average (mean) of each subgroup of measurements over time. It helps you monitor the process mean and detect shifts or trends in your process.";
      case "r":
        return "The R Chart shows the range (difference between the highest and lowest values) within each subgroup. It is used to monitor the variability or dispersion of your process.";
      case "c":
        return "The C Chart tracks the count of defects or nonconformities in each sample. It is useful for monitoring the number of defects per unit or batch.";
      case "p":
        return "The P Chart displays the proportion (percentage) of defective items in each subgroup. It is used to monitor the quality level of a process when data is pass/fail or defective/non-defective.";
      default:
        return "This control chart helps you monitor your process for stability and detect unusual variations.";
    }
  };

  const outOfControlCount = chartData.filter(point => point.outOfControl).length;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const point = payload[0].payload;
      let description = "";
      switch (chartType) {
        case "xbar":
          description = `Subgroup ${label}: Mean = ${point.value.toFixed(3)}`;
          break;
        case "r":
          description = `Subgroup ${label}: Range = ${point.value.toFixed(3)}`;
          break;
        case "c":
          description = `Subgroup ${label}: Count of defects = ${point.value}`;
          break;
        case "p":
          description = `Subgroup ${label}: Proportion defective = ${point.value}`;
          break;
        default:
          description = `Subgroup ${label}: Value = ${point.value}`;
      }
      if (point.outOfControl) {
        description += " (Out of Control)";
      }
      return (
        <div className="bg-white p-2 border rounded shadow text-xs">
          <strong>{description}</strong>
        </div>
      );
    }
    return null;
  };

  async function handleChatSubmit() {
    setChatResponse("Thinking...");
    const values = chartData.map(point => point.value);
    const contextPrompt = `I have a ${getChartTitle()} for ${productionConfig?.variable} (${productionConfig?.productionType}) measuring ${productionConfig?.parameter}. The data points are: ${values.join(', ')}. The control limits are UCL=${controlLimits?.ucl.toFixed(3)}, CL=${controlLimits?.cl.toFixed(3)}, LCL=${controlLimits?.lcl.toFixed(3)}.`;

    try {
      const res = await fetch("http://localhost:5000/api/ai/gemini-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: contextPrompt + " My question is: " + chatInput }),
      });
      const json = await res.json();
      setChatResponse(json.answer || json.result || json.error || "No response from AI.");
      setChatInput(""); // Clear input after response
    } catch (e) {
      setChatResponse("Error connecting to AI service.");
    }
  }

  async function generateReport() {
    setReport("Generating report...");
    try {
      const res = await fetch("http://localhost:5000/api/ai/gemini-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Generate a detailed production data report in clear, well-structured sections (no table, no bullet points, no asterisks, no markdown). 
          Use section headings like "Summary", "Process Stability", "Out-of-Control Points", and "Recommendations". 
          Make the report concise, readable, and suitable for direct display in a web app. 
          Chart Type: ${getChartTitle()}
          Production Variable: ${productionConfig?.variable}
          Production Type: ${productionConfig?.productionType}
          Parameter Monitored: ${productionConfig?.parameter}
          Sample Size: ${productionConfig?.sampleSize}
          Data Points: ${JSON.stringify(chartData.map(p => p.value))}
          Control Limits: UCL=${controlLimits?.ucl.toFixed(3)}, CL=${controlLimits?.cl.toFixed(3)}, LCL=${controlLimits?.lcl.toFixed(3)}
          Estimated Process Standard Deviation (Sigma): ${controlLimits?.estimatedStdDev !== null && controlLimits?.estimatedStdDev !== undefined && !isNaN(controlLimits.estimatedStdDev) ? controlLimits.estimatedStdDev.toFixed(3) : 'N/A'}
          Number of Out-of-Control Points: ${outOfControlCount}
          `,
        }),
      });
      const json = await res.json();
      setReport(
        json.report ||
        json.result ||
        json.answer ||
        JSON.stringify(json) ||
        "No report generated."
      );
    } catch (e) {
      setReport("Error generating report.");
    }
  }

  const handleDownloadChart = useCallback(async () => {
    if (!chartRef.current) {
      console.error("Chart reference not found.");
      return;
    }
    try {
      const canvas = await html2canvas(chartRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
      });
      canvas.toBlob((blob) => {
        if (blob) {
          const chartFileName = `${getChartTitle().replace(/\s/g, '-')}-Chart-${new Date().toISOString().slice(0, 10)}.png`;
          saveAs(blob, chartFileName);
        } else {
          console.error("Failed to generate blob from canvas.");
        }
      }, 'image/png');
    } catch (error) {
      console.error("Error downloading chart:", error);
    }
  }, [chartType]);

  // Download as TXT (Word-compatible)
  const handleDownloadWord = () => {
    if (!report) return;
    const blob = new Blob([report.replace(/\*/g, "")], { type: "text/plain;charset=utf-8" });
    saveAs(blob, `AI-Report-${new Date().toISOString().slice(0, 10)}.doc`);
  };

  // Download as PDF
  const handleDownloadPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    const lines = doc.splitTextToSize(report.replace(/\*/g, ""), 180);
    doc.setTextColor(33, 86, 219); // Blue
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(lines, 10, 20);
    doc.save(`AI-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  function getAISuggestion(chartType: string) {
    switch (chartType) {
      case "xbar":
        return "Possible causes: Tool wear, incorrect calibration, operator error, or material inconsistency.";
      case "r":
        return "Possible causes: Sudden process disturbance, measurement error, or inconsistent raw materials.";
      case "c":
        return "Possible causes: Process contamination, equipment malfunction, or operator oversight.";
      case "p":
        return "Possible causes: Supplier issues, process drift, or environmental changes.";
      default:
        return "No suggestion available.";
    }
  }

  return (
    <div className="min-h-screen bg-blue-50 via-white to-gray-200 p-6">
      <h1 className="text-3xl font-bold mb-6 text-center">Chart Visualization</h1>
      {!isDataAvailable ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center p-4">
              <p className="mb-4">No data or control limits available. Please compute control limits first.</p>
              <Button onClick={() => navigate("/chart-selection")}>Go to Chart Selection</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{getChartTitle()}</CardTitle>
              <CardDescription>
                {getChartExplanation()}
                <br />
                Control Chart with Upper Control Limit (UCL): {controlLimits?.ucl.toFixed(3)},
                Center Line (CL): {controlLimits?.cl.toFixed(3)},
                Lower Control Limit (LCL): {controlLimits?.lcl.toFixed(3)}
                {controlLimits?.estimatedStdDev !== null && controlLimits?.estimatedStdDev !== undefined && !isNaN(controlLimits.estimatedStdDev) && (
                  <>
                    <br />
                    Estimated Process Standard Deviation ($\sigma$): {controlLimits.estimatedStdDev.toFixed(3)}
                  </>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="w-full h-[400px]" ref={chartRef}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{
                      top: 10,
                      right: 30,
                      left: 20,
                      bottom: 30,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="subgroupId"
                      label={{ value: 'Subgroup', position: 'insideBottomRight', offset: -10 }}
                      tick={({ x, y, payload }) => {
                        // Find the corresponding data point to get the production number and date
                        const point = chartData.find(d => d.subgroupId === payload.value);
                        return (
                          <g transform={`translate(${x},${y})`}>
                            <text x={0} y={0} dy={10} textAnchor="middle" fill="#666">
                              {payload.value}
                            </text>
                            {point?.productionNumber && (
                              <text
                                x={0}
                                y={15}
                                dy={0}
                                textAnchor="middle"
                                fill="#0070f3"
                                fontSize="11"
                                fontWeight="bold"
                              >
                                {point.productionNumber}
                              </text>
                            )}
                            {point?.date && (
                              <text
                                x={0}
                                y={28}
                                dy={0}
                                textAnchor="middle"
                                fill="#999"
                                fontSize="10"
                              >
                                ({point.date})
                              </text>
                            )}
                          </g>
                        );
                      }}
                    />
                    <YAxis
                      label={{ value: 'Value', angle: -90, position: 'insideLeft' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine
                      y={controlLimits!.ucl}
                      label="UCL"
                      stroke="red"
                      strokeDasharray="3 3"
                    />
                    <ReferenceLine
                      y={controlLimits!.cl}
                      label="CL"
                      stroke="green"
                    />
                    <ReferenceLine
                      y={controlLimits!.lcl}
                      label="LCL"
                      stroke="red"
                      strokeDasharray="3 3"
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="blue"
                      activeDot={{ r: 8 }}
                      dot={(props: any) => {
                        const isOut = chartData[props.index]?.outOfControl;
                        return (
                          <circle
                            cx={props.cx}
                            cy={props.cy}
                            r={isOut ? 6 : 4}
                            fill={isOut ? "red" : "blue"}
                            strokeWidth={isOut ? 2 : 0}
                            stroke={isOut ? "darkred" : "none"}
                          />
                        );
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 p-4 border rounded-md bg-muted/30">
                <h3 className="font-semibold mb-2">Analysis Summary</h3>
                <p>Total Points: {chartData.length}</p>
                <p>Out of Control Points: {outOfControlCount}</p>
                {outOfControlCount > 0 && (
                  <p className="text-red-600">
                    Warning: {outOfControlCount} points exceed control limits, indicating potential process issues.
                  </p>
                )}
                <div className="mt-4">
                  <strong>AI Suggestions:</strong>
                  <p>{getAISuggestion(chartType)}</p>
                </div>
              </div>
              {outOfControlCount > 0 && (
                <div className="mt-2 p-2 bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 rounded">
                  <strong>AI Suggestion:</strong> {getAISuggestion(chartType)}
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => navigate("/chart-selection")}>
                Change Chart
              </Button>
              <Button variant="outline" onClick={handleDownloadChart}>
                Download Chart
              </Button>
            </CardFooter>
          </Card>
          <div className="mt-6 p-4 border rounded bg-white shadow-md">
            <h3 className="font-semibold mb-2 text-lg text-blue-700 flex items-center gap-2">
              <span role="img" aria-label="robot">🤖</span> Ask AI about your data
            </h3>
            {!chatResponse && (
              <div className="flex gap-2 items-center">
                <input
                  className="border rounded px-3 py-2 flex-1 focus:outline-none focus:ring-2 focus:ring-blue-300 text-base"
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  placeholder="e.g. Is my process stable?"
                  onKeyDown={e => { if (e.key === "Enter") handleChatSubmit(); }}
                  style={{ fontFamily: 'inherit' }}
                />
                <Button onClick={handleChatSubmit} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded shadow">
                  {chatResponse === "Thinking..." ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                      </svg>
                      Thinking...
                    </span>
                  ) : "Ask"}
                </Button>
              </div>
            )}
            {chatResponse && (
              <>
                <div className="mt-4">
                  <div
                    className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg px-6 py-5 shadow-inner w-full font-mono text-lg text-blue-900 transition-all duration-300"
                    style={{ fontFamily: "'Fira Mono', 'Consolas', 'Menlo', monospace", fontSize: "1.15rem", lineHeight: 1.7 }}
                  >
                    {(chatResponse || "").replace(/\*/g, "")}
                  </div>
                </div>
                <div className="flex gap-2 items-center mt-4">
                  <input
                    className="border rounded px-3 py-2 flex-1 focus:outline-none focus:ring-2 focus:ring-blue-300 text-base"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    placeholder="Ask another question..."
                    onKeyDown={e => { if (e.key === "Enter") handleChatSubmit(); }}
                    style={{ fontFamily: 'inherit' }}
                  />
                  <Button onClick={handleChatSubmit} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded shadow">
                    {chatResponse === "Thinking..." ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                        </svg>
                        Thinking...
                      </span>
                    ) : "Ask"}
                  </Button>
                </div>
              </>
            )}
          </div>
          <Button onClick={generateReport} className="mt-4">
            Generate AI Report
          </Button>
          {report && (
            <div
              className="mt-4 p-6 rounded-lg border border-blue-200 bg-blue-50 shadow text-blue-800 font-sans"
              style={{ whiteSpace: "pre-line", fontSize: "1.05rem", lineHeight: 1.7 }}
            >
              {report.replace(/\*/g, "")}
              <div className="flex gap-4 mt-6">
                <Button onClick={handleDownloadWord} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Download as Word
                </Button>
                <Button onClick={handleDownloadPDF} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Download as PDF
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ChartVisualization;
