// api-server/src/nodes/crawl.ts
// Node 1: Crawl ticket content from Odoo and extract CRM ID

import { executeKw, extractCrmId, extractPhoneNumber, stripHtml } from "odoo-auto-cli/src/helpers.js";
import { getLeadIdByPhone } from "allocation-cli/src/lib/getLeadId.js";
import type { TicketStateType } from "../state.js";

/**
 * Crawl Node — reads ticket details via Odoo XML-RPC.
 *
 * - Fetches ticket by ID using `executeKw`
 * - Strips HTML from description
 * - Extracts CRM Lead ID if present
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
  let crmId = extractCrmId(rawDescription);

  if (!crmId) {
    const crmPhone = extractPhoneNumber(ticket.description || "");
    if (crmPhone) {
      try {
        crmId = await getLeadIdByPhone(crmPhone);
      } catch (err: unknown) {
        console.error("   >>> Failed to fetch CRM lead by phone:", err);
        crmId = null;
      }
    }
  }

  console.log(`   Name: ${ticket.name}`);
  console.log(`   Partner: ${ticket.partner_id ? ticket.partner_id[1] : "(none)"}`);
  console.log(`   CRM ID: ${crmId ?? "(none)"}`);
  console.log(`   Content: ${content.substring(0, 120)}…`);

  return {
    ticketName: ticket.name,
    content,
    crmId,
  };
}
