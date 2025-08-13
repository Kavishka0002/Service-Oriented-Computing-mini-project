// server.js
const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const bodyParser = require('body-parser');

// Setup environment variables with dotenv (optional)
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;
const mongoURI = process.env.MONGO_URI;        // Your MongoDB Atlas connection string
const API_KEY = process.env.API_KEY;            // Your fixed API key for requests

// Connect to MongoDB Atlas
mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB Atlas'))
.catch(err => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});

// Define the schema for weather and safety data
const weatherSafetySchema = new mongoose.Schema({
  country: { type: String, required: true },
  city: { type: String },
  timestamp: { type: Date, default: Date.now },
  covidStats: {
    cases: Number,
    deaths: Number,
    recovered: Number,
    // add additional fields as needed
  },
  weather: {
    temperature: Number,
    description: String,
    humidity: Number,
    windSpeed: Number,
    // add additional fields as needed
  },
  travelAdvisory: {
    score: Number,
    message: String,
    lastUpdated: Date,
  },
  // You can extend this with other aggregated API data here
});

// Create model for MongoDB
const WeatherSafetyData = mongoose.model('WeatherSafetyData', weatherSafetySchema);

// Middleware
app.use(bodyParser.json());

// Logging middleware
app.use(morgan('combined'));

// API key validation middleware
function validateApiKey(req, res, next) {
  const clientApiKey = req.headers['x-api-key'];
  if (!clientApiKey || clientApiKey !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API Key' });
  }
  next();
}

// Basic rate limiter middleware: 100 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100,
  message: "Too many requests from this IP, please try again later."
});
app.use(limiter);

// Routes

// POST /api/weather-safety-data : save new travel report
app.post('/api/weather-safety-data', validateApiKey, async (req, res) => {
  try {
    const data = req.body;

    // Basic validation (expand as needed)
    if (!data.country) {
      return res.status(400).json({ error: 'Country is required' });
    }

    // Create a document and save to MongoDB
    const report = new WeatherSafetyData({
      country: data.country,
      city: data.city || null,
      timestamp: data.timestamp || new Date(),
      covidStats: data.covidStats || {},
      weather: data.weather || {},
      travelAdvisory: data.travelAdvisory || {},
    });

    await report.save();

    res.status(201).json({ message: 'Weather and safety data saved successfully' });
  } catch (err) {
    console.error('Error saving data:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/user-searches?country=CountryName&limit=10 : retrieve stored travel reports
app.get('/api/user-searches', validateApiKey, async (req, res) => {
  try {
    const country = req.query.country;
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);

    if (!country) {
      return res.status(400).json({ error: 'Country query parameter is required' });
    }

    const records = await WeatherSafetyData.find({ country: country })
                          .sort({ timestamp: -1 })
                          .limit(limit)
                          .exec();

    res.json({ data: records });
  } catch (err) {
    console.error('Error retrieving data:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.send('Server is up and running');
});

app.listen(port, () => {
  console.log(`TravelSafe Hub backend listening at http://localhost:${port}`);
});
