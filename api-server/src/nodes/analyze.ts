import type { TicketStateType } from "../state.js";
import { logger } from "../utils/logger.js";
import { callAgentHeadless } from "../agent/agent-cli.js";

interface AgentClassificationResult {
  needsAllocation: boolean;
  templateName: string;
  confidence: number;
  summary?: string;
  trendTags?: string[];
}

const EMPTY_CLASSIFICATION: AgentClassificationResult = {
  needsAllocation: false,
  templateName: "",
  confidence: 0,
};
export async function analyzeNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n[Analyze ${state.ticketId}] Classifying ticket #${state.ticketId}…`);
  const userMessage = `Ticket ID: ${state.ticketId}\nTicket Name: ${state.ticketName}\nCRM IDs: ${state.crmIds?.length ? state.crmIds.join(", ") : "NOT FOUND"}\nContent:\n${state.content}`;

  let responseContent = "";
  try {
    responseContent = await callAgentHeadless(userMessage);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`   >>> Headless Agent execution failed:`, msg);
    throw new Error(`Agent CLI failed for ticket #${state.ticketId}: ${msg}`);
  }

  let parsed: AgentClassificationResult;
  try {
    parsed = JSON.parse(responseContent) as AgentClassificationResult;
  } catch {
    console.error("   >>> Failed to parse AI response");
    parsed = { ...EMPTY_CLASSIFICATION };
  }

  // Fallback limits
  if (parsed.confidence < 70) {
    console.log(`   >>> Low confidence (${parsed.confidence}%) — forcing skip`);
    parsed.needsAllocation = false;
    parsed.templateName = "";
  }
  if (parsed.needsAllocation && (!state.crmIds || state.crmIds.length === 0)) {
    console.log("   >>> Allocation requested but no CRM IDs found — turning off allocation");
    parsed.needsAllocation = false;
  }

  console.log(`   Needs Allocation: ${parsed.needsAllocation}`);
  console.log(`   Template: ${parsed.templateName || "(none)"}`);
  console.log(`   Confidence: ${parsed.confidence}%`);

  const payload: Record<string, unknown> = {};
  if (parsed.needsAllocation && state.crmIds?.length > 0) {
    payload.leadIds = state.crmIds;
  }

  const newState: Partial<TicketStateType> = {
    needsAllocation: parsed.needsAllocation || false,
    templateName: parsed.templateName || "",
    confidence: parsed.confidence || 0,
    payload,
    isApproved: false,
    agentSummary: parsed.summary || "AI could not generate a summary.",
    trendTags: Array.isArray(parsed.trendTags) ? parsed.trendTags : [],
  };

  const combinedState = { ...state, ...newState };
  const stage = (combinedState.confidence! > 70 && combinedState.templateName) ? "classified" : "pending";

  await logger.logState(state.ticketId, stage, combinedState);
  await logger.info(state.ticketId, combinedState);

  if (newState.trendTags && newState.trendTags.length > 0 && newState.confidence! > 70) {
    await logger.logTrendTags(state.ticketId, newState.trendTags);
  }

  return newState;
}
