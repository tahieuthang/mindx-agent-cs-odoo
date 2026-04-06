import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import webhookRouter from './routes/webhook.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure env variables are loaded from the workspace level
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
// Override with api-server specific .env if it exists
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
app.use(express.json());

app.use(webhookRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Odoo Auto-Agent Webhook Server is running on port ${PORT}`);
  console.log(`Listening for POST requests on /api/webhook/odoo`);
});
