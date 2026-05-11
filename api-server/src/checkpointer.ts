// api-server/src/checkpointer.ts
// Redis checkpointer — persists LangGraph state across restarts

import { ShallowRedisSaver } from "@langchain/langgraph-checkpoint-redis/shallow";
import dotenv from "dotenv";

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// TTL for checkpoint keys: default 7 days (604800s). Tickets pending approval
// longer than TTL will lose their resume state — set higher if your team's SLA requires it.
const CHECKPOINT_TTL_SECONDS = parseInt(process.env.CHECKPOINT_TTL_SECONDS ?? "604800", 10);

let checkpointer: ShallowRedisSaver | null = null;

/**
 * Initialise (or return existing) Redis checkpointer.
 * Call this once at server startup.
 */
export async function getCheckpointer(): Promise<ShallowRedisSaver> {
  if (checkpointer) return checkpointer;

  checkpointer = await ShallowRedisSaver.fromUrl(REDIS_URL, {
    defaultTTL: CHECKPOINT_TTL_SECONDS,
  });
  console.log(`>>> Redis checkpointer ready (TTL: ${CHECKPOINT_TTL_SECONDS}s)`);
  return checkpointer;
}

/**
 * Gracefully close the Redis checkpointer connection.
 */
export async function closeCheckpointer(): Promise<void> {
  if (checkpointer) {
    await checkpointer.end();
    checkpointer = null;
    console.log("Redis checkpointer connection closed");
  }
}
