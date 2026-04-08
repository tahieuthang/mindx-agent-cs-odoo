import { ChatOpenAI } from "@langchain/openai";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { TicketStateType } from "../state.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const runbookPath = path.resolve(__dirname, "../../runbook-auto.md");
const templateDescPath = path.resolve(__dirname, "../../../odoo-auto-cli/template/.template-description.json");

const RUNBOOK = fs.readFileSync(runbookPath, "utf-8");
const TEMPLATE_DESCRIPTIONS = fs.readFileSync(templateDescPath, "utf-8");

const model = new ChatOpenAI({
  model: "gpt-5-nano",
  modelKwargs: { reasoning_effort: "high" },
});

const SYSTEM_PROMPT = `You are a customer-support ticket classifier for MindX CRM.

## RUNBOOK RULES
${RUNBOOK}

## AVAILABLE TEMPLATES
${TEMPLATE_DESCRIPTIONS}

Analyze the ticket and decide BOTH whether allocation is needed AND which template to send.
Also provide a short 1-2 sentence "summary" of the ticket issue and context.
Output JSON only following the schema in the runbook, with an added "summary" string field.`;

export async function analyzeNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n[Analyze ${state.ticketId}] Classifying ticket #${state.ticketId}…`);
  const userMessage = `Ticket ID: ${state.ticketId}\nTicket Name: ${state.ticketName}\nCRM ID: ${state.crmId ?? "NOT FOUND"}\nContent:\n${state.content}`;

  const response = await model.invoke(
    [
      { role: "system", content: SYSTEM_PROMPT },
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

  return {
    needsAllocation: parsed.needsAllocation || false,
    templateName: parsed.templateName || "",
    confidence: parsed.confidence || 0,
    payload,
    isApproved: false,
    agentSummary: parsed.summary || "AI could not generate a summary.",
  };
}
