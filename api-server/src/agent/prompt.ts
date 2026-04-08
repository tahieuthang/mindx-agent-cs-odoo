import fs from "fs";
import { fileURLToPath } from "url";

const runbookPath = fileURLToPath(new URL("../../runbook-auto.md", import.meta.url));
const templateDescPath = fileURLToPath(
  new URL("../../../odoo-auto-cli/template/.template-description.json", import.meta.url),
);

function readPromptSources(): { runbook: string; templateDescriptions: string } {
  return {
    runbook: fs.readFileSync(runbookPath, "utf-8"),
    templateDescriptions: fs.readFileSync(templateDescPath, "utf-8"),
  };
}

export function buildAnalyzeSystemPrompt(): string {
  const { runbook, templateDescriptions } = readPromptSources();
  return `You are a customer-support ticket classifier for MindX CRM.

## RUNBOOK RULES
${runbook}

## AVAILABLE TEMPLATES
${templateDescriptions}

Analyze the ticket and decide BOTH whether allocation is needed AND which template to send.
Also provide a short 1-2 sentence "summary" of the ticket issue and context.
Output JSON only following the schema in the runbook, with an added "summary" string field.`;
}

export const ANALYZE_SYSTEM_PROMPT = buildAnalyzeSystemPrompt();
