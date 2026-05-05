/**
 * @deprecated This node is no longer used.
 * Allocation is now performed autonomously by the headless Agent CLI
 * (Codex/Cursor) during the `analyze` step, guided by .agent/skills/allocation/SKILL.md.
 * This file is kept for rollback reference only. Do NOT re-import into graph.ts.
 */
import { readCrmToken, getOrder, resetPayment, updatePayment } from 'allocation-cli/dist/lib/allocation.js';
import type { TicketStateType } from "../state.js";

export async function autoAllocationNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  if (!state.needsAllocation) {
    return {};
  }

  const leadIds = state.payload?.leadIds as string[] | undefined;
  if (!leadIds || leadIds.length === 0) {
    console.log("   >>> Allocation flagged but no leadIds in payload");
    return {};
  }

  console.log(`\n [Auto-Allocation] Executing automatically for leads: ${leadIds.join(', ')}`);
  
  let finalResultText = "";
  let crmRemainingForSingleLead: number | null = null;

  try {
    const crmToken = readCrmToken();

    for (const leadId of leadIds) {
      console.log(`   --- Processing lead: ${leadId} ---`);
      try {
        const order = await getOrder(leadId, crmToken, "v2");
        const { payments } = order;

        if (payments.length === 0) {
          console.log(`   No payments found for lead ${leadId}`);
          finalResultText += `[${leadId}] No payments found. `;
          continue;
        }

        for (const payment of payments) {
          await resetPayment(leadId, crmToken, order, payment, "v2");
        }

        for (const [i, payment] of payments.entries()) {
          await updatePayment(leadId, crmToken, order, payment, i, payments.length, "v2");
        }

        console.log(`   Allocation completed automatically for ${leadId}! Remaining: ${order.remaining}`);
        if (leadIds.length === 1) {
          crmRemainingForSingleLead = order.remaining;
        }
        finalResultText += `[${leadId}] allocated ${payments.length} payment(s), remaining: ${order.remaining}. `;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`   Auto-Allocation error for lead ${leadId}:`, msg);
        finalResultText += `[${leadId}] Error: ${msg}. `;
      }
    }

    const patch: Partial<TicketStateType> = {
      result: finalResultText.trim(),
      crmRemaining: crmRemainingForSingleLead,
    };

    if (leadIds.length === 1 && state.templateName === "allocation.html" && crmRemainingForSingleLead !== null && crmRemainingForSingleLead > 0) {
      patch.templateName = "pay-not-full.html";
      console.log(`   Template corrected: allocation.html → pay-not-full.html (remaining > 0)`);
    }

    return patch;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`   Auto-Allocation global error:`, msg);
    return { result: `Auto-Allocation global error: ${msg}` };
  }
}
