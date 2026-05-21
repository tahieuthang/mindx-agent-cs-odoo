// webhook-executor/src/index.ts
// Express server that receives Odoo webhooks and dispatches to Agent CLI

import express from "express";
import dotenv from "dotenv";
import { dispatchToAgent } from "./dispatcher.js";

dotenv.config();

const PORT = Number(process.env.WEBHOOK_PORT) || 3000;

interface OdooWebhookPayload {
  _action?: string;
  _id?: number;
  _model?: string;
  id?: number;
  x_studio_agent_reply?: string;
}

async function main() {
  const app = express();
  app.use(express.json());

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "webhook-executor" });
  });

  // Main webhook endpoint — receives Odoo webhook payloads
  app.post("/webhook/odoo-action", (req, res) => {
    const payload = req.body as OdooWebhookPayload;

    console.log(`\n[Webhook] Received: ${JSON.stringify(payload).slice(0, 300)}`);

    // Validate required fields
    const ticketId = payload.id ?? payload._id;
    const agentReply = payload.x_studio_agent_reply;

    if (!ticketId || typeof ticketId !== "number") {
      res.status(400).json({ error: "Missing or invalid ticket id" });
      return;
    }

    if (!agentReply || typeof agentReply !== "string" || agentReply.trim().length === 0) {
      res.status(400).json({ error: "Missing or empty x_studio_agent_reply" });
      return;
    }

    // Respond immediately to avoid Odoo timeout, then process in background
    res.status(200).json({
      status: "accepted",
      ticket_id: ticketId,
      message: "Webhook received. Agent is processing in the background.",
    });

    // Dispatch to Agent CLI in the background
    dispatchToAgent(ticketId, agentReply.trim()).catch((err) => {
      console.error(`[Webhook] Background dispatch failed for ticket #${ticketId}:`, err);
    });
  });

  // Start listening
  app.listen(PORT, () => {
    console.log(`\n Webhook Executor running on http://localhost:${PORT}`);
    console.log(`   POST /webhook/odoo-action  — receive Odoo webhooks`);
    console.log(`   GET  /health               — health check\n`);
  });
}

main().catch((error) => {
  console.error(">>> Fatal error:", error);
  process.exit(1);
});
