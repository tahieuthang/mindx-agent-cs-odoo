import type { TicketStateType } from "../state.js";
import { logger } from "../utils/logger.js";
import { analyzeModel } from "../agent/model.js";
import { ANALYZE_SYSTEM_PROMPT } from "../agent/prompt.js";

export async function analyzeNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n[Analyze ${state.ticketId}] Classifying ticket #${state.ticketId}…`);
  const userMessage = `Ticket ID: ${state.ticketId}\nTicket Name: ${state.ticketName}\nCRM ID: ${state.crmId ?? "NOT FOUND"}\nContent:\n${state.content}`;

  const response = await analyzeModel.invoke(
    [
      { role: "system", content: ANALYZE_SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    { response_format: { type: "json_object" } }
  );

  let parsed: any;
  try {
    parsed = JSON.parse(response.content as string);
  } catch {
    console.error("   >>> Failed to parse AI response");
    parsed = { needsAllocation: false, templateName: "", confidence: 0 };
  }

  // Fallback limits
  if (parsed.confidence < 70) {
    console.log(`   >>> Low confidence (${parsed.confidence}%) — forcing skip`);
    parsed.needsAllocation = false;
    parsed.templateName = "";
  }
  if (parsed.needsAllocation && !state.crmId) {
    console.log("   >>> Allocation requested but no CRM ID found — turning off allocation");
    parsed.needsAllocation = false;
  }

  console.log(`   Needs Allocation: ${parsed.needsAllocation}`);
  console.log(`   Template: ${parsed.templateName || "(none)"}`);
  console.log(`   Confidence: ${parsed.confidence}%`);

  const payload: Record<string, unknown> = {};
  if (parsed.needsAllocation && state.crmId) {
    payload.leadId = state.crmId;
  }

  const newState: Partial<TicketStateType> = {
    needsAllocation: parsed.needsAllocation || false,
    templateName: parsed.templateName || "",
    confidence: parsed.confidence || 0,
    payload,
    isApproved: false,
    agentSummary: parsed.summary || "AI could not generate a summary.",
  };

  const combinedState = { ...state, ...newState };
  const stage = combinedState.confidence! < 70 ? "pending" : "classified";
  
  await logger.logState(state.ticketId, stage, combinedState);
  await logger.info(state.ticketId, combinedState);

  return newState;
}
