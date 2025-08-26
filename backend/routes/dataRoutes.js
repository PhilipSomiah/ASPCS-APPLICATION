// backend/routes/dataRoutes.js
const express = require('express');
const router = express.Router();
const path = require('path');
const DataModel = require(path.join(__dirname, '../models/DataModels'));


// POST endpoint to save data
router.post('/save', async (req, res) => {
  try {
    console.log("Received data in backend:", req.body);
    const savedData = await DataModel.insertMany(req.body);
    res.status(201).json(savedData);
  } catch (err) {
    res.status(400).json({ message: 'Failed to save data', error: err.message });
  }
});

// GET endpoint to fetch all saved data
router.get('/all', async (req, res) => {
  try {
    const data = await DataModel.find().sort({ createdAt: -1 });
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch data', error: err.message });
  }
});

// DELETE endpoint to delete a data entry by ID
router.delete('/delete/:id', async (req, res) => {
  try {
    const deleted = await DataModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Data not found' });
    }
    res.status(200).json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete data', error: err.message });
  }
});

// backend/routes/dataRoutes.js
router.put('/update/:id', async (req, res) => {
  try {
    const updated = await DataModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: 'Update failed', error: err.message });
  }
});



module.exports = router;
