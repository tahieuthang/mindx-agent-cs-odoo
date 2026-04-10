// api-server/src/checkpointer.ts
// MongoDB checkpointer — persists LangGraph state across restarts

import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/api-server";

let client: MongoClient | null = null;
let checkpointer: MongoDBSaver | null = null;

/**
 * Initialise (or return existing) MongoDB client + checkpointer.
 * Call this once at server startup.
 */
export async function getCheckpointer(): Promise<MongoDBSaver> {
  if (checkpointer) return checkpointer;

  client = new MongoClient(MONGODB_URI);
  await client.connect();
  console.log(">>> MongoDB connected for checkpointer");

  checkpointer = new MongoDBSaver({ client });
  return checkpointer;
}

/**
 * Get the raw MongoDB client (for direct queries if needed).
 */
export function getMongoClient(): MongoClient {
  if (!client) throw new Error("MongoDB client not initialised — call getCheckpointer() first");
  return client;
}

/**
 * Gracefully close the MongoDB connection.
 */
export async function closeCheckpointer(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    checkpointer = null;
    console.log("MongoDB connection closed");
  }
}
