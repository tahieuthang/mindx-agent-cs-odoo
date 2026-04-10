// api-server/src/queue.ts
// In-memory task queue with concurrency control

import PQueue from "p-queue";

/**
 * Ticket processing queue.
 *
 * concurrency = 2 to avoid overwhelming Odoo XML-RPC
 * and OpenAI rate limits simultaneously.
 */
export const ticketQueue: InstanceType<typeof PQueue> = new PQueue({ concurrency: 2 });

ticketQueue.on("active", () => {
  console.log(
    `>>> Queue: working on task. Size: ${ticketQueue.size}  Pending: ${ticketQueue.pending}`,
  );
});

ticketQueue.on("idle", () => {
  console.log(">>> Queue: all tasks completed");
});

ticketQueue.on("error", (error: Error) => {
  console.error(">>> Queue task error:", error);
});
