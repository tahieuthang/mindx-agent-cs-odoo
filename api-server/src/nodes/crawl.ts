// api-server/src/nodes/crawl.ts
// Node 1: Crawl ticket content from Odoo and extract CRM ID

import { executeKw, extractCrmIds, extractPhoneNumbers, stripHtml } from 'odoo-auto-cli/dist/helpers.js';
import { getLeadIdsByPhone } from 'allocation-cli/dist/lib/getLeadId.js';
import type { TicketStateType } from "../state.js";

/**
 * Crawl Node — reads ticket details via Odoo XML-RPC.
 *
 * - Fetches ticket by ID using `executeKw`
 * - Strips HTML from description
 * - Resolves CRM lead IDs from phone numbers in the description (all leads per phone via `getLeadIdsByPhone`)
 */
export async function crawlNode(
  state: TicketStateType,
): Promise<Partial<TicketStateType>> {
  const ticketId = state.ticketId;
  console.log(`\n [Crawl ${ticketId}] Reading ticket #${ticketId}…`);

  const tickets = await executeKw("helpdesk.ticket", "search_read", [
    [[["id", "=", ticketId]]],
    { fields: ["id", "name", "description", "partner_id"], limit: 1 },
  ]);

  if (!tickets || tickets.length === 0) {
    throw new Error(`Ticket #${ticketId} not found in Odoo`);
  }

  const ticket = tickets[0];
  const rawDescription: string = ticket.description || "";
  let content = rawDescription ? stripHtml(rawDescription) : "(empty)";
  // Hide phone number in content
  content = content.replace(/(?:\+?84|0)[\d\s.-]{8,13}\b/g, "[HIDDEN_PHONE]");
  const crmIds: string[] = extractCrmIds(rawDescription);

  const phoneNumbers = extractPhoneNumbers(rawDescription);
  for (const crmPhone of phoneNumbers) {
    try {
      const ids = await getLeadIdsByPhone(crmPhone);
      for (const id of ids) {
        if (!crmIds.includes(id)) {
          crmIds.push(id);
        }
      }
    } catch (err: unknown) {
      console.error(`   >>> Failed to fetch CRM lead for phone ${crmPhone}:`, err);
    }
  }

  console.log(`   Name: ${ticket.name}`);
  console.log(`   Partner: ${ticket.partner_id ? ticket.partner_id[1] : "(none)"}`);
  console.log(`   CRM IDs: ${crmIds.length > 0 ? crmIds.join(", ") : "(none)"}`);
  console.log(`   Content: ${content.substring(0, 120)}…`);

  return {
    ticketName: ticket.name,
    content,
    crmIds,
  };
}
