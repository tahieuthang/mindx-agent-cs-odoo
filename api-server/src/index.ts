// api-server/src/index.ts
// Express server entry point

import express from "express";
import dotenv from "dotenv";
import { buildGraph } from "./graph.js";
import { createWebhookRouter } from "./routes/webhook.js";
import { createApproveRouter } from "./routes/approve.js";
import { createSlackRouter } from "./routes/slack.js";
import { closeCheckpointer } from "./checkpointer.js";
import { ticketQueue } from "./queue.js";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

async function main() {
  console.log(" Starting API Server…\n");

  // Build the LangGraph (also connects MongoDB)
  const graph = await buildGraph();

  // Create Express app
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Health check
  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      queue: {
        size: ticketQueue.size,
        pending: ticketQueue.pending,
      },
    });
  });

  // Mount routes
  app.use("/api/webhook", createWebhookRouter(graph));
  app.use("/api/webhook", createApproveRouter(graph));
  app.use("/api/webhook", createSlackRouter(graph));

  // Start listening
  app.listen(PORT, () => {
    console.log(`\n API Server running on http://localhost:${PORT}`);
    console.log(`   POST /api/webhook/odoo     — receive Odoo webhooks`);
    console.log(`   POST /api/webhook/approve   — approve/reject tickets via CLI`);
    console.log(`   POST /api/webhook/slack-interactivity — approve/reject via Slack`);
    console.log(`   GET  /health                — health check\n`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log("\n Shutting down…");
    await ticketQueue.onIdle();
    await closeCheckpointer();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(">>> Fatal error:", error);
  process.exit(1);
});
