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
