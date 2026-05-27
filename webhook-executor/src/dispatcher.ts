import { callAgentHeadless } from "./agent-cli.js";
import { getExecutorSystemPrompt } from "./prompt.js";

/**
 * Dispatch a human-approved instruction to the Agent CLI for execution.
 *
 * The agent will:
 * 1. Interpret the free-text instruction
 * 2. Read the appropriate skill and execute commands (allocation, reply, etc.)
 * 3. Post an internal note on the Odoo ticket with the result
 *
 * @param ticketId  Odoo ticket ID
 * @param agentReply  Free-text instruction from x_studio_agent_reply
 */
export async function dispatchToAgent(ticketId: number, agentReply: string): Promise<void> {
  console.log(`\n[Dispatcher] Ticket #${ticketId} — dispatching to Agent CLI`);
  console.log(`[Dispatcher] Instruction: ${agentReply.slice(0, 200)}${agentReply.length > 200 ? "…" : ""}`);

  const prompt = getExecutorSystemPrompt(ticketId, agentReply);

  try {
    const result = await callAgentHeadless(prompt);
    console.log(`[Dispatcher] Agent completed for ticket #${ticketId}`);
    if (result) {
      console.log(`[Dispatcher] Agent output: ${result.slice(0, 300)}${result.length > 300 ? "…" : ""}`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Dispatcher] Agent failed for ticket #${ticketId}: ${msg}`);
  }
}
