import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getTools(): OpenAI.Chat.ChatCompletionTool[] {
  const templateDescPath = path.resolve(__dirname, '../../../template/.template-description.json');
  let templatesStr = 'Available templates:';
  try {
    const data = JSON.parse(fs.readFileSync(templateDescPath, 'utf8'));
    templatesStr = Object.keys(data).join(', ');
  } catch (e) {
    console.error("Could not load template descriptions", e);
  }

  return [
    {
      type: "function",
      function: {
        name: "allocate_payments",
        description: "Resolve enrollment/payment allocation error for a CRM lead. Run this tool ONLY if the ticket mentions problems like 'không enroll được', 'lỗi phân bổ', 'not enrolled', 'học phí khóa học bị sai', 'sai giá sản phẩm', or similar enrollment/pricing allocation failures. REQUIREMENT: You MUST have a valid CRM Lead ID.",
        parameters: {
          type: "object",
          properties: {
            lead_id: { type: "string", description: "The CRM Lead ID (24-char hex) extracted from the ticket." }
          },
          required: ["lead_id"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "reply_ticket",
        description: "Reply to an Odoo Helpdesk ticket using an HTML template. Use this to respond to the user based on your analysis or after resolving their issue.",
        parameters: {
          type: "object",
          properties: {
            ticket_id: { type: "number", description: "Odoo Helpdesk ticket ID" },
            template_name: {
              type: "string",
              description: `Template filename to use. MUST be one of: ${templatesStr}.`
            }
          },
          required: ["ticket_id", "template_name"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "log_ticket_status",
        description: "ALWAYS call this tool at the very end to record the final outcome of the ticket into the logging system.",
        parameters: {
          type: "object",
          properties: {
            ticket_id: { type: "number", description: "Odoo Helpdesk ticket ID." },
            status: { 
              type: "string", 
              enum: ["pending", "classified", "completed"],
              description: "Final outcome. USE 'pending' if issue is unknown. USE 'classified' if issue is known but you lack info like CRM ID so no action or mail was sent. USE 'completed' if issue was fully resolved and mail was successfully sent."
             },
            summary: { type: "string", description: "A brief 1-sentence summary of what happened and why." }
          },
          required: ["ticket_id", "status", "summary"]
        }
      }
    }
  ];
}
export function getTemplateDescriptions(): string {
  const templateDescPath = path.resolve(__dirname, '../../../template/.template-description.json');
  try {
    return fs.readFileSync(templateDescPath, 'utf8');
  } catch (e) {
    return "{}";
  }
}
