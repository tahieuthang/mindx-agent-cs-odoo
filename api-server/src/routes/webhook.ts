// api-server/src/routes/webhook.ts
// POST /api/webhook/odoo — receives ticket events from Odoo

import { Router } from "express";
import { ticketQueue } from "../queue.js";
import { connectOdoo, executeKw } from "odoo-auto-cli/src/helpers.js";
import type { buildGraph } from "../graph.js";

type Graph = Awaited<ReturnType<typeof buildGraph>>;

export function createWebhookRouter(graph: Graph): Router {
  const router = Router();

  /**
   * POST /api/webhook/odoo
   *
   * Odoo fires this webhook with { ticket_id: number }.
   * We immediately return 200 OK and queue the ticket for async processing.
   * The queue worker invokes the LangGraph which runs until the review node
   * interrupts (pauses) and persists state to MongoDB.
   */
  router.post("/odoo", (req, res) => {
    // extract ID
    let rawId = req.body?.ticket_id || req.body?.id || req.body?._id;

    if (!rawId && Array.isArray(req.body) && req.body.length > 0) {
      rawId = req.body[0].ticket_id || req.body[0].id || req.body[0]._id;
    }

    const ticketId = Number(rawId);

    if (!rawId || isNaN(ticketId)) {
      console.log(`[Webhook] Unrecognized payload:`, JSON.stringify(req.body, null, 2));
      res.status(400).json({ error: "Missing or invalid ticket id in payload" });
      return;
    }

    console.log(`\n>>> Webhook received: ticket_id=${ticketId}`);

    // Enqueue — fire and forget
    ticketQueue.add(async () => {
      try {
        // Ensure Odoo connection is ready
        await connectOdoo();
        // Only tickets that already exist on Odoo are allowed.
        const tickets = await executeKw("helpdesk.ticket", "search_read", [
          [[["id", "=", ticketId]]],
          { fields: ["id"], limit: 1 },
        ]);

        if (!tickets || tickets.length === 0) {
          console.error(`>>> Ticket #${ticketId} not found in Odoo. Skipping graph and DB records.`);
          return;
        }

        const threadId = String(ticketId);
        console.log(`\n Queue worker: processing ticket #${ticketId} (thread: ${threadId})`);

        // Invoke the graph — it will run crawl → analyze → review(interrupt)
        // and then pause, saving state to MongoDB
        await graph.invoke(
          {
            ticketId,
            content: "",
            ticketName: "",
            crmId: null,
            needsAllocation: false,
            templateName: "",
            confidence: 0,
            payload: {},
            isApproved: false,
            result: "",
          },
          {
            configurable: { thread_id: threadId },
            durability: "exit",
          },
        );

        console.log(`>>> Ticket #${ticketId} processed and paused at review`);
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
      }
    });

    res.status(200).json({
      status: "queued",
      ticket_id: ticketId,
      message: `Ticket #${ticketId} has been queued for processing`,
    });
  });

  return router;
}
