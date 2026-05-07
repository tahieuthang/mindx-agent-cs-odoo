// api-server/src/index.ts
// Express server entry point

import express from "express";
import dotenv from "dotenv";
import { spawnSync } from "child_process";
import { connectOdoo } from "odoo-auto-cli/dist/helpers.js";
import { buildGraph } from "./graph.js";
import { startWatcher } from "./watcher.js";
import { createApproveRouter } from "./routes/approve.js";
import { createSlackRouter } from "./routes/slack.js";
import { closeCheckpointer, getMongoClient } from "./checkpointer.js";
import { checkRedisReady, ticketQueue, startQueueWorker } from "./queue.js";
import { startReportWorker, scheduleWeeklyReport } from "./report-queue.js";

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
  app.get("/health", async (_req, res) => {
    const counts = await ticketQueue.getJobCounts();
    res.json({
      status: "ok",
      queue: counts,
    });
  });

  app.get("/ready", async (_req, res) => {
    const checks: Record<string, { ok: boolean; detail?: string }> = {
      redis: { ok: true },
      mongo: { ok: true },
      odoo: { ok: true },
      agentCli: { ok: true },
    };

    try {
      await checkRedisReady();
    } catch (error) {
      checks.redis = {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      };
    }

    try {
      const mongoClient = getMongoClient();
      await mongoClient.db("admin").command({ ping: 1 });
    } catch (error) {
      checks.mongo = {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      };
    }

    try {
      await connectOdoo();
    } catch (error) {
      checks.odoo = {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      };
    }

    try {
      const agentName = process.env.AGENT_NAME || "agent";
      const result = spawnSync("which", [agentName], { encoding: "utf8" });
      if (result.status !== 0) {
        checks.agentCli = {
          ok: false,
          detail: `Command not found in PATH: ${agentName}`,
        };
      }
    } catch (error) {
      checks.agentCli = {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      };
    }

    const isReady = Object.values(checks).every((check) => check.ok);
    const queue = await ticketQueue.getJobCounts().catch(() => undefined);
    res.status(isReady ? 200 : 503).json({
      status: isReady ? "ready" : "not_ready",
      checks,
      queue,
    });
  });

  // Start Watcher and Queue Worker
  startWatcher();
  const worker = startQueueWorker(graph);
  const reportWorker = startReportWorker();
  
  // Schedule the weekly report job
  await scheduleWeeklyReport();

  // Mount routes
  app.use("/api/webhook", createApproveRouter(graph));
  app.use("/api/webhook", createSlackRouter(graph));

  // Start listening
  app.listen(PORT, () => {
    console.log(`\n API Server running on http://localhost:${PORT}`);
    console.log(`   POST /api/webhook/approve   — approve/reject tickets via CLI`);
    console.log(`   POST /api/webhook/slack-interactivity — approve/reject via Slack`);
    console.log(`   GET  /health                — health check\n`);
    console.log(`   GET  /ready                 — readiness check\n`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log("\n Shutting down…");
    await worker.close();
    await reportWorker.close();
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
