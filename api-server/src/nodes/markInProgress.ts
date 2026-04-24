import { executeKw } from 'odoo-auto-cli/dist/helpers.js';
import type { TicketStateType } from "../state.js";
import dotenv from "dotenv";

dotenv.config();
const ODOO_IN_PROGRESS_STAGE_NAME = process.env.ODOO_IN_PROGRESS_STAGE_NAME || "in progress";

export async function markInProgressNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  // Defensive check: only proceed if the ticket was successfully classified
  if (state.confidence! < 70 || !state.templateName) {
    return {};
  }

  console.log(`\n [Mark In Progress ${state.ticketId}] Ticket #${state.ticketId}`);

  try {
    const stages = await executeKw("helpdesk.stage", "search_read", [
      [[["name", "ilike", `%${ODOO_IN_PROGRESS_STAGE_NAME}%`]]],
      { fields: ["id", "name"], limit: 1 },
    ]);

    if (!stages || stages.length === 0) {
      console.error(`   >>> Error: Not found stage matching "${ODOO_IN_PROGRESS_STAGE_NAME}" in Odoo system.`);
      return {};
    }

    const targetStageId = stages[0].id;

    const isSuccess = await executeKw("helpdesk.ticket", "write", [
      [[state.ticketId], { stage_id: targetStageId }]
    ]);

    if (isSuccess) {
      console.log(`   >>> Ticket #${state.ticketId} stage changed to "${stages[0].name}"!`);
    } else {
      console.log(`   >>> Cannot change stage of ticket ${state.ticketId}`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   >>> Change stage error:`, msg);
  }

  return {};
}
