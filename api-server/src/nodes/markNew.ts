import { executeKw } from 'odoo-auto-cli/dist/helpers.js';
import type { TicketStateType } from "../state.js";

export async function markNew(state: TicketStateType): Promise<Partial<TicketStateType>> {
  if (state.isApproved) {
    return {};
  }

  console.log(`\n [Mark New ${state.ticketId}] Ticket #${state.ticketId}`);

  try {
    // Check stage New ID
    const stages = await executeKw('helpdesk.stage', 'search_read', [
      [[['name', '=', 'New']]],
      { fields: ['id'], limit: 1 },
    ]);

    if (!stages || stages.length === 0) {
      const msg = `Not found stage "New" in Odoo system.`;
      console.error(`   >>> Error: ${msg}`);
      return { result: (state.result ? state.result + " | " : "") + msg };
    }

    const targetStageId = stages[0].id;

    // We do not check if the ticket is already in this stage or not as requested
    const isSuccess = await executeKw('helpdesk.ticket', 'write', [
      [[state.ticketId], { stage_id: targetStageId }]
    ]);

    if (isSuccess) {
      console.log(`   >>> Ticket stage changed to "New"!`);
      return {
        result: (state.result ? state.result + " | " : "") + `Stage changed to New`
      };
    } else {
      console.log(`   >>> Cannot change stage of ticket ${state.ticketId}`);
      return {
        result: (state.result ? state.result + " | " : "") + `Failed to change stage`
      };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   >>> Change stage error:`, msg);
    return {
      result: (state.result ? state.result + " | " : "") + `Change stage error: ${msg}`
    };
  }
}
