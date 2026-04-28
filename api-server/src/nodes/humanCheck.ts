import { interrupt } from "@langchain/langgraph";
import type { TicketStateType } from "../state.js";

export async function humanCheck(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n [Human Check ${state.ticketId}] Ticket #${state.ticketId}`);

  if (!state.templateName) {
    console.log(`   No email template proposed — Auto-approving (no human review needed)`);
    return { isApproved: true };
  }

  console.log(`   Waiting for human approval to send email...`);
  console.log(`   Template: ${state.templateName}`);
  console.log(`   Confidence: ${state.confidence}%`);

  const approval = interrupt({
    ticketId: state.ticketId,
    ticketName: state.ticketName,
    templateName: state.templateName,
    confidence: state.confidence,
    message: `Ticket #${state.ticketId}: Propose sending template ${state.templateName}. Approve?`,
  });

  const isApproved = typeof approval === "object" && approval !== null
    ? Boolean((approval as Record<string, unknown>).isApproved)
    : Boolean(approval);

  console.log(`   Human responded: isApproved=${isApproved}`);

  return {
    isApproved,
  };
}
