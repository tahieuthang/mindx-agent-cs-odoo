import { executeKw, connectOdoo } from 'odoo-auto-cli/dist/helpers.js';
import { ticketQueue } from "./queue.js";
import { Redis } from "ioredis";

const connection = new Redis(process.env.REDIS_URL || "redis://:redis_password_here@localhost:6379", { maxRetriesPerRequest: null });

const POLLING_INTERVAL = 300000; // 300 seconds
const FETCH_LIMIT = 10;

export function startWatcher() {
  console.log(`\n Starting Watcher: Polling interval ${POLLING_INTERVAL / 1000}s, limit ${FETCH_LIMIT}...`);

  const poll = async () => {
    try {
      // 1. Get last ticket ID from Redis
      const lastIdStr = await connection.get("last_scanned_ticket_id");
      const lastTicketId = lastIdStr ? parseInt(lastIdStr, 10) : 3732;

      console.log(`[Watcher] Polling for new tickets (ID > ${lastTicketId})...`);

      // 2. Fetch new tickets from Odoo 
      await connectOdoo();
      const tickets = await executeKw("helpdesk.ticket", "search_read", [
        [[["id", ">", lastTicketId]]],
        { fields: ["id"], limit: FETCH_LIMIT, order: "id asc" }
      ]);

      if (!tickets || tickets.length === 0) {
        return;
      }

      console.log(`[Watcher] Found ${tickets.length} new incoming tickets.`);

      // 3. Dispatch to BullMQ + update cursor
      let maxId = lastTicketId;

      for (const ticket of tickets) {
        // Enqueue
        await ticketQueue.add("processTicket", { ticketId: ticket.id }, {
          jobId: `ticket-${ticket.id}`, // avoids duplicate queue entries
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: true, // Tự xả Ticket khỏi Redis sau khi xong để trống RAM
          removeOnFail: { count: 100 } // Chỉ giữ lại 100 vé lỗi gần nhất để làm Log
        });

        if (ticket.id > maxId) {
          maxId = ticket.id;
        }
      }

      // 4. Update cursor
      await connection.set("last_scanned_ticket_id", maxId);
      console.log(`[Watcher] Enqueued ${tickets.length} tickets. Updated cursor to ID ${maxId}.`);

    } catch (error) {
      console.error("[Watcher] Error during polling:", error);
    }
  };

  // Run immediately, then interval
  poll();
  setInterval(poll, POLLING_INTERVAL);
}
