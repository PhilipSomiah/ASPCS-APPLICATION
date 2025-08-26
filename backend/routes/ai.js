// backend/routes/ai.js
require('dotenv').config();
const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

router.post('/gemini-query', async (req, res) => {
  try {
    const { prompt } = req.body;

    const model = gemini.getGenerativeModel({ model: "gemini-1.5-flash" }); // Use FLASH
    const result = await model.generateContent(prompt);

    const response = await result.response.text();
    res.json({ answer: response });

  } catch (error) {
    console.error('Gemini API error:', error);
    res.status(500).json({ error: error.message || 'Gemini query failed' });
  }
});

module.exports = router;
