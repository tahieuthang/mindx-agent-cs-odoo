// api-server/src/routes/approve.ts
// POST /api/webhook/approve — human approves or rejects a paused ticket

import { Router } from "express";
import { Command } from "@langchain/langgraph";
import type { buildGraph } from "../graph.js";

type Graph = Awaited<ReturnType<typeof buildGraph>>;

export function createApproveRouter(graph: Graph): Router {
  const router = Router();

  /**
   * POST /api/webhook/approve
   *
   * Payload: { ticket_id: number, approve: boolean }
   *
   * Resumes the paused LangGraph for the given ticket.
   * If approve === true  → Execute node runs the proposed action.
   * If approve === false → Execute node skips and records rejection.
   */
  router.post("/approve", async (req, res) => {
    const ticketId: number | undefined = req.body?.ticket_id;
    const approve: boolean = req.body?.approve === true;

    if (!ticketId || typeof ticketId !== "number") {
      res.status(400).json({ error: "Missing or invalid ticket_id (must be a number)" });
      return;
    }

    const threadId = String(ticketId);
    console.log(`\n>>> Approve request: ticket_id=${ticketId}, approve=${approve}`);

    try {
      // Only approve tickets that have a checkpoint currently on pause.
      const state = await graph.getState({ configurable: { thread_id: threadId } });

      if (!state || !state.next || state.next.length === 0) {
        console.log(`>>> Ticket #${ticketId} is not paused. Rejecting approve request.`);
        res.status(400).json({
          error: "Ticket is not waiting for approval or does not exist.",
          ticket_id: ticketId
        });
        return;
      }

      // Resume the graph from the interrupt point
      // Command({ resume }) provides the value that interrupt() returns
      const result = await graph.invoke(
        new Command({ resume: { isApproved: approve } }),
        {
          configurable: { thread_id: threadId },
          durability: "exit",
        },
      );

      console.log(`>>> Ticket #${ticketId} ${approve ? "approved and executed" : "rejected"}`);

      res.status(200).json({
        status: approve ? "executed" : "rejected",
        ticket_id: ticketId,
        result: result?.result || "Done",
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`>>> Error resuming ticket #${ticketId}:`, message);

      res.status(500).json({
        error: "Failed to resume ticket processing",
        detail: message,
        ticket_id: ticketId,
      });
    }
  });

  return router;
}
