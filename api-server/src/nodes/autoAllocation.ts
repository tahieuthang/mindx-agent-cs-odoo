import { readCrmToken, getOrder, resetPayment, updatePayment } from "allocation-cli/src/lib/allocation.js";
import type { TicketStateType } from "../state.js";

export async function autoAllocationNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  if (!state.needsAllocation) {
    return {};
  }

  const leadId = state.payload?.leadId as string | undefined;
  if (!leadId) {
    console.log("   >>> Allocation flagged but no leadId in payload");
    return {};
  }

  console.log(`\n [Auto-Allocation ${leadId}] Executing automatically for lead: ${leadId}`);
  try {
    const crmToken = readCrmToken();
    const order = await getOrder(leadId, crmToken, "v2");
    const { payments } = order;

    if (payments.length === 0) {
      console.log(`   No payments found`);
      return { result: "Auto-Allocation: no payments found." };
    }

    for (const payment of payments) {
      await resetPayment(leadId, crmToken, order, payment, "v2");
    }

    for (const [i, payment] of payments.entries()) {
      await updatePayment(leadId, crmToken, order, payment, i, payments.length, "v2");
    }

    console.log(`   Allocation completed automatically!`);
    console.log(`   Remaining: ${order.remaining}`);
    return { result: `Auto-Allocation completed for ${payments.length} payment(s). Remaining: ${order.remaining}` };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   Auto-Allocation error:`, msg);
    return { result: `Auto-Allocation error: ${msg}` };
  }
}
