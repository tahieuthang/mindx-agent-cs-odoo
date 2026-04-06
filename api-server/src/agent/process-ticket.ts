import OpenAI from 'openai';
import fs from 'fs';
import { crawlTicket } from '../tools/odoo.js';
import { allocatePayments } from '../tools/allocation.js';
import { replyTicket } from '../tools/reply.js';
import { logTicketStatus, TicketStatus } from '../tools/logger.js';
import { getTools, getTemplateDescriptions } from './tool-definitions.js';

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

const openai = new OpenAI();

export async function processTicket(ticketId: number) {
  console.log(`\n========================================`);
  console.log(`[Agent] Start processing ticket ${ticketId}`);

  // 1. Crawl ticket
  const ticketInfo = await crawlTicket(ticketId);
  if (!ticketInfo) {
    console.error(`[Agent] Ticket ${ticketId} not found.`);
    return;
  }

  console.log(`[Agent] Crawled ticket: ${ticketInfo.name} (CRM ID: ${ticketInfo.crmId || 'None'})`);

  const templateDesc = getTemplateDescriptions();

  const _filename = fileURLToPath(import.meta.url);
  const _dirname = path.dirname(_filename);
  const runbookPath = path.resolve(_dirname, '../../runbook-auto.md');
  let runbookContent = "";
  try {
    runbookContent = fs.readFileSync(runbookPath, 'utf8');
  } catch (err) {
    console.error(`[Agent] Warning: Could not read runbook.md at ${runbookPath}`);
    runbookContent = "No runbook provided. Please follow basic allocation and reply rules.";
  }

  const systemPrompt = `You are an AI support agent managing Odoo Helpdesk tickets for MindX CRM.
Your objective is to analyze the ticket and take the appropriate actions using the supplied tools.

Below is your official RUNBOOK. You MUST strictly follow the operating procedures and rules defined here:

<runbook>
${runbookContent}
</runbook>

When using the 'reply_ticket' tool, you MUST select one of the following templates based on their descriptions:
<templates>
${templateDesc}
</templates>

Execute tools autonomously. DO NOT ask the user for confirmation.`;

  const userPrompt = `Ticket ID: ${ticketInfo.id}
Name: ${ticketInfo.name}
Description:
${ticketInfo.description}

Extracted CRM ID: ${ticketInfo.crmId || "None found"}`;

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ];

  const tools = getTools();
  const baseModel = process.env.OPENAI_MODEL || "gpt-5-nano";

  let iterations = 0;
  while (iterations < 3) {
    iterations++;
    console.log(`[Agent] Calling OpenAI (Iteration ${iterations})...`);

    const chatParams: any = {
      model: baseModel,
      messages: messages,
      tools: tools,
    };

    // Apply reasoning_effort if using a model that might support it
    if (baseModel.includes("gpt-5-nano") || baseModel.includes("o1") || baseModel.includes("o3")) {
      chatParams.reasoning_effort = "high";
    }

    try {
      const response = await openai.chat.completions.create(chatParams);
      const message = response.choices[0].message;

      messages.push(message);

      if (!message.tool_calls || message.tool_calls.length === 0) {
        console.log(`[Agent] OpenAI finished processing.`);
        if (message.content) {
          console.log(`[Agent] Final message: ${message.content}`);
        }
        break;
      }

      // Execute tools
      for (const toolCall of message.tool_calls) {
        const toolName = toolCall.function.name;
        const args = JSON.parse(toolCall.function.arguments);
        console.log(`[Agent] Executing tool: ${toolName} with args:`, args);

        let resultStr = "";
        try {
          if (toolName === "allocate_payments") {
            const result = await allocatePayments(args.lead_id);
            resultStr = JSON.stringify(result);
          } else if (toolName === "reply_ticket") {
            const result = await replyTicket(args.ticket_id, args.template_name);
            resultStr = JSON.stringify(result);
          } else if (toolName === "log_ticket_status") {
            const result = await logTicketStatus(args.ticket_id, ticketInfo.name, args.status as TicketStatus, args.summary, ticketInfo);
            resultStr = JSON.stringify(result);
          } else {
            resultStr = JSON.stringify({ error: "Unknown tool" });
          }
        } catch (err: any) {
          resultStr = JSON.stringify({ error: err.message || String(err) });
        }

        console.log(`[Agent] Tool result: ${resultStr}`);
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: resultStr
        });
      }
    } catch (apiErr: any) {
      console.error(`[Agent] OpenAI API Error:`, apiErr.message || String(apiErr));
      break;
    }
  }

  console.log(`[Agent] Finished processing ticket ${ticketId}`);
  console.log(`========================================\n`);
}
