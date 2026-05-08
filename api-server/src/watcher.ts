import { executeKw, connectOdoo } from 'odoo-auto-cli/dist/helpers.js';
import { ticketQueue } from "./queue.js";

const DEFAULT_POLLING_INTERVAL_MS = 300_000; // similar 300000, 5 minutes
const DEFAULT_FETCH_LIMIT = 10;
const MAX_BACKOFF_MS = 1_800_000; // 30 minutes max backoff
const POLLING_INTERVAL_MS = parsePollingIntervalMs(
  process.env.WATCHER_POLLING_INTERVAL_MS,
  DEFAULT_POLLING_INTERVAL_MS,
);
const FETCH_LIMIT = parseFetchLimit(process.env.WATCHER_FETCH_LIMIT, DEFAULT_FETCH_LIMIT);

function parsePollingIntervalMs(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 1_000 ? fallback : parsed;
}

function parseFetchLimit(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 1 ? fallback : parsed;
}

export function startWatcher(): { stop: () => void } {
  console.log(`\n Starting Watcher: Polling every ${POLLING_INTERVAL_MS / 1000}s, fetch limit ${FETCH_LIMIT}...`);

  let consecutiveErrors = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const scheduleNext = () => {
    if (stopped) return;
    const delay = consecutiveErrors > 0
      ? Math.min(POLLING_INTERVAL_MS * Math.pow(2, consecutiveErrors - 1), MAX_BACKOFF_MS)
      : POLLING_INTERVAL_MS;
    timeoutId = setTimeout(poll, delay);
  };

  const poll = async () => {
    if (stopped) return;

    try {
      console.log(`[Watcher] Polling for visible New tickets...`);

      // Fetch tickets visible to the current Odoo account and still in New stage.
      await connectOdoo();
      const tickets = await executeKw("helpdesk.ticket", "search_read", [
        [[["stage_id", "ilike", "New"]]],
        { fields: ["id"], limit: FETCH_LIMIT, order: "id desc" }
      ]);

      if (!tickets || tickets.length === 0) {
        consecutiveErrors = 0;
        scheduleNext();
        return;
      }

      console.log(`[Watcher] Found ${tickets.length} new incoming tickets.`);

      for (const ticket of tickets) {
        // Enqueue
        await ticketQueue.add("processTicket", { ticketId: ticket.id }, {
          jobId: `ticket-${ticket.id}`, // avoids duplicate queue entries
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: true, // Tự xả Ticket khỏi Redis sau khi xong để trống RAM
          removeOnFail: { count: 100 } // Chỉ giữ lại 100 vé lỗi gần nhất để làm Log
        });
      }

      console.log(`[Watcher] Enqueued ${tickets.length} visible New tickets.`);

      consecutiveErrors = 0;
    } catch (error) {
      consecutiveErrors++;
      const nextDelay = Math.min(
        POLLING_INTERVAL_MS * Math.pow(2, consecutiveErrors - 1),
        MAX_BACKOFF_MS,
      );
      console.error(
        `[Watcher] Error during polling (consecutive errors: ${consecutiveErrors}, next retry in ${nextDelay / 1000}s):`,
        error,
      );
    }

    scheduleNext();
  };

  // Run immediately
  poll();

  return {
    stop: () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
      console.log("[Watcher] Stopped.");
    },
  };
}
