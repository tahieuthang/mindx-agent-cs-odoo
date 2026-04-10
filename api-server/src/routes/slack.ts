import { Router } from "express";
import { Command } from "@langchain/langgraph";
import type { buildGraph } from "../graph.js";

type Graph = Awaited<ReturnType<typeof buildGraph>>;

export function createSlackRouter(graph: Graph): Router {
  const router = Router();

  router.post("/slack-interactivity", async (req, res) => {
    try {
      // Slack block action payloads are wrapped inside `payload` string field if URL encoded
      let parsedPayload;
      if (req.body.payload && typeof req.body.payload === "string") {
        parsedPayload = JSON.parse(req.body.payload);
      } else {
        parsedPayload = req.body;
      }

      if (parsedPayload.type !== "block_actions") {
        res.status(200).send();
        return;
      }

      const action = parsedPayload.actions?.[0];
      if (!action || !action.value) {
        res.status(200).send();
        return;
      }

      const actionValue = action.value; // ex: "approve_76"
      const match = actionValue.match(/^(approve|reject)_(\d+)$/);

      if (!match) {
        // Unknown action format
        res.status(200).send();
        return;
      }

      const isApprove = match[1] === "approve";
      const ticketId = parseInt(match[2], 10);
      const threadId = String(ticketId);

      // Verify thread is actually paused and awaiting approval
      const state = await graph.getState({ configurable: { thread_id: threadId } });

      if (!state || !state.next || state.next.length === 0) {
        console.log(`>>> Slack Interactivity: Ticket #${ticketId} is not paused.`);
        // Remove buttons and show error
        res.status(200).json({
          replace_original: true,
          text: `Ticket #${ticketId} not exist or already processed!`
        });
        return;
      }

      console.log(`\n>>> Slack interaction received: ticket_id=${ticketId}, action=${isApprove ? "APPROVE" : "REJECT"}`);

      // We respond immediately to Slack with a replacement text to avoid the 3.0 second timeout limit
      // and remove the interactive buttons so they can't click twice.
      res.status(200).json({
        replace_original: true,
        text: `Processing **${isApprove ? "APPROVE" : "REJECT"}** for Ticket #${ticketId}...`
      });

      // Resume graph in the background
      graph.invoke(
        new Command({ resume: { isApproved: isApprove } }),
        {
          configurable: { thread_id: threadId },
          durability: "exit",
        }
      ).then(() => {
        console.log(`>>> Graph completion for Slack Ticket #${ticketId} finished`);
      }).catch((err) => {
        console.error(`>>> Failed to finish graph for Ticket #${ticketId}:`, err);
      });

    } catch (error) {
      console.error(">>> Error handling Slack interactivity:", error);
      res.status(500).send("Internal Server Error");
    }
  });

  return router;
}
