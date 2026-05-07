import { executeKw, loadTemplate } from 'odoo-auto-cli/dist/helpers.js';
import type { TicketStateType } from "../state.js";
import { logger } from "../utils/logger.js";

export async function sendMail(state: TicketStateType): Promise<Partial<TicketStateType>> {
  if (!state.templateName) {
    return {};
  }

  console.log(`\n [Send Mail ${state.ticketId}] Ticket #${state.ticketId}`);


  try {
    const templateName = state.templateName;
    console.log(`   Sending template: ${templateName}`);

    const body = await loadTemplate(templateName);

    const payload = {
      model: "helpdesk.ticket",
      res_ids: [state.ticketId],
      body,
      composition_mode: "comment",
      message_type: "comment",
    };

    const wizardId = await executeKw("mail.compose.message", "create", [[payload]]);
    await executeKw("mail.compose.message", "action_send_mail", [[wizardId]]);

    console.log(`   >>> Email sent!`);

    const newState = {
      emailSent: true,
      result: (state.result ? state.result + " | " : "") + `Template "${templateName}" sent`
    };
    await logger.logState(state.ticketId, "completed", { ...state, ...newState });
    
    return newState;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   >>> Email error:`, msg);
    
    const newState = {
      emailSent: false,
      result: (state.result ? state.result + " | " : "") + `Email error: ${msg}`
    };
    await logger.logState(state.ticketId, "failed", { ...state, ...newState });
    return newState;
  }
}
