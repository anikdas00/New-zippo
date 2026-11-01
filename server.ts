import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { generateSmartFuelHighlights, generateRefillInsights } from './src/server/geminiHandler.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Express API proxy for Gemini AI calls
app.post('/api/ai-insights', async (req, res) => {
  try {
    const data = req.body || {};
    const result = await generateSmartFuelHighlights(data);
    res.json({
      highlights: result.highlights,
      suggestedDefaultMl: result.suggestedDefaultMl,
      insight: result.highlights.join('\n'),
      status: 'ok',
    });
  } catch (err: any) {
    console.error('Express AI Insights Error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Serve static frontend build from dist folder
const distPath = path.resolve(__dirname, 'dist');
app.use(express.static(distPath));

// Fallback to index.html for SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.resolve(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Zippo Refill Tracker Express Server running on port ${PORT}`);
});
