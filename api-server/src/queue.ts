import { Redis } from "ioredis";
import { Queue, Worker } from "bullmq";
import { connectOdoo } from 'odoo-auto-cli/dist/helpers.js';
import type { buildGraph } from "./graph.js";

export const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", { maxRetriesPerRequest: null });
const QUEUE_CONCURRENCY = parsePositiveInteger(process.env.QUEUE_CONCURRENCY, 1);

export const ticketQueue = new Queue("odoo_tickets", { connection });

type Graph = Awaited<ReturnType<typeof buildGraph>>;

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 1 ? fallback : parsed;
}

export async function checkRedisReady(): Promise<void> {
  await connection.ping();
}

export function startQueueWorker(graph: Graph) {
  console.log(`>>> Queue worker concurrency: ${QUEUE_CONCURRENCY}`);
  const worker = new Worker("odoo_tickets", async (job) => {
    const ticketId = Number(job.data.ticketId);

    console.log(`\n Queue worker: processing ticket #${ticketId} (Job ID: ${job.id})`);

    try {
      // Ensure Odoo connection is ready
      await connectOdoo();

      const threadId = String(ticketId);

      // Invoke the graph — runs crawl → analyze → review(interrupt) 
      // and then pauses, saving state to MongoDB
      const finalState = await graph.invoke(
        {
          ticketId,
          preflightSkipped: false,
          content: "",
          ticketName: "",
          crmIds: [],
          crmRemaining: null,
          needsAllocation: false,
          templateName: "",
          confidence: 0,
          payload: {},
          isApproved: false,
          emailSent: false,
          result: "",
          agentSummary: "",
          trendTags: [],
        },
        {
          configurable: { thread_id: threadId },
          durability: "exit",
        },
      );

      if (finalState?.preflightSkipped) {
        console.log(`>>> Ticket #${ticketId} skipped at preflight`);
      } else {
        console.log(`>>> Ticket #${ticketId} processed and paused at review`);
      }
    } catch (error: unknown) {
      // GraphInterrupt is expected — it means the graph paused at review
      if (error && typeof error === "object" && "name" in error) {
        const err = error as { name: string };
        if (err.name === "GraphInterrupt") {
          console.log(`>>> Ticket #${ticketId} paused at review (GraphInterrupt)`);
          return;
        }
      }
      console.error(`>>> Error processing ticket #${ticketId}:`, error);
      throw error; // Let BullMQ handle retry mechanism
    }
  }, { connection, concurrency: QUEUE_CONCURRENCY });

  worker.on("completed", (job) => {
    console.log(`>>> Job completed: ${job.id}`);
  });

  worker.on("failed", (job, err) => {
    console.error(`>>> Job failed: ${job?.id} with error ${err.message}`);
  });

  return worker;
}
