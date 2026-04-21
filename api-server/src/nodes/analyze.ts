import { executeKw } from "odoo-auto-cli/src/helpers.js";
import type { TicketStateType } from "../state.js";
import { logger } from "../utils/logger.js";
import { callAgentHeadless } from "../agent/agent-cli.js";

async function trySetHelpdeskStageInProgress(ticketId: number): Promise<void> {
  try {
    const stages = await executeKw("helpdesk.stage", "search_read", [
      [[["name", "ilike", "%on hold%"]]], // The odoo configuration is incorrect, so "on hold" is "in progress"
      { fields: ["id", "name"], limit: 1 },
    ]);

    if (!stages || stages.length === 0) {
      console.error(`   >>> Error: Not found stage matching "in progress" in Odoo system.`);
      return;
    }

    const targetStageId = stages[0].id;

    const isSuccess = await executeKw("helpdesk.ticket", "write", [
      [[ticketId], { stage_id: targetStageId }]
    ]);

    if (isSuccess) {
      console.log(`   >>> Ticket #${ticketId} stage changed to "${stages[0].name}"!`);
    } else {
      console.log(`   >>> Cannot change stage of ticket ${ticketId}`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   >>> Change stage error:`, msg);
  }
}

export async function analyzeNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n[Analyze ${state.ticketId}] Classifying ticket #${state.ticketId}…`);
  const userMessage = `Ticket ID: ${state.ticketId}\nTicket Name: ${state.ticketName}\nCRM IDs: ${state.crmIds?.length ? state.crmIds.join(", ") : "NOT FOUND"}\nContent:\n${state.content}`;

  let responseContent = "";
  try {
    responseContent = await callAgentHeadless(userMessage);
  } catch (err: unknown) {
    console.error(`   >>> Headless Agent execution failed:`, err);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(responseContent);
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
  };

  const combinedState = { ...state, ...newState };
  const stage = (combinedState.confidence! > 70 && combinedState.templateName) ? "classified" : "pending";

  await logger.logState(state.ticketId, stage, combinedState);
  await logger.info(state.ticketId, combinedState);

  const finalConfidence = Number(parsed.confidence) || 0;
  const finalTemplate = String(parsed.templateName || "").trim();
  if (finalConfidence > 70 && finalTemplate) {
    try {
      await trySetHelpdeskStageInProgress(state.ticketId);
    } catch (err: unknown) {
      console.error(`   >>> In progress stage update failed:`, err);
    }
  }

  return newState;
}
