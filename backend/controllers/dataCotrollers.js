const DataEntry = require("../models/DataEntry");

// POST /api/data - Save new data entry
const createDataEntry = async (req, res) => {
  try {
    const { subgroupId, values, date, productionNumber, variable, specificVariable, productionType, parameter } = req.body;

    if (!subgroupId || !values || !date || !productionNumber || !variable || !specificVariable || !productionType || !parameter) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const entry = new DataEntry({
      subgroupId,
      values,
      date,
      productionNumber,
      variable,
      specificVariable,
      productionType,
      parameter
    });

    await entry.save();
    res.status(201).json({ message: "Data entry saved successfully", entry }); // Improved message
  } catch (error) {
    console.error("Error creating data entry:", error); // Log the error on the server
    res.status(400).json({ error: error.message });
  }
};

// GET /api/data - Get all data entries
const getAllDataEntries = async (req, res) => {
  try {
    const entries = await DataEntry.find().sort({ date: 1 });
    if (!entries || entries.length === 0) {
      return res.status(404).json({ message: "No data entries found" });
    }
    res.status(200).json(entries);
  } catch (error) {
    console.error("Error getting all data entries:", error); // Log the error on the server
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  createDataEntry,
  getAllDataEntries,
};