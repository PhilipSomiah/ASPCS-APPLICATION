// backend/server.js

// Load environment variables
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

// Route imports
const dataRoutes = require('./routes/dataRoutes');
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/ai'); // Gemini AI route

const app = express();

// --- CORS Configuration ---
const corsOptions = {
  origin: ['http://localhost:3000', 'http://localhost:8080'], // Frontend origins
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
  optionsSuccessStatus: 204,
};
app.use(cors(corsOptions));

// --- Middleware ---
app.use(express.json()); // Parse JSON body

// --- API Routes ---
app.use('/api/data', dataRoutes);     // e.g. /api/data/some-endpoint
app.use('/api/auth', authRoutes);     // e.g. /api/auth/login
app.use('/api/ai', aiRoutes);         // e.g. /api/ai/gemini-query

// --- MongoDB Connection ---
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// --- Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
