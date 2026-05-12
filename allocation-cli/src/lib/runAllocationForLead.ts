import {
  getOrder,
  updatePayment,
  resetPayment,
  type AllocationState,
  type CrmVersion,
} from "./allocation.js";

export type RunAllocationForLeadInput = {
  leadId: string;
  dryRun: boolean;
  crmToken: string;
  crmVersion: CrmVersion;
  log?: (msg: string) => void;
};

/**
 * Reset all payment allocations to zero, then re-allocate amounts per product line.
 */
export async function runAllocationForLead(input: RunAllocationForLeadInput): Promise<void> {
  const log = input.log ?? ((msg: string) => console.log(msg));
  const order = await getOrder(input.leadId, input.crmToken, input.crmVersion);
  const { payments } = order;

  log(`Lead: ${input.leadId}`);
  log(`Total payments: ${payments.length}`);

  if (payments.length === 0) {
    log("No payments found.");
    return;
  }

  log(`\n--- Phase 1: Reset all allocations to zero ---`);
  for (const payment of payments) {
    await resetPayment(
      input.leadId,
      input.crmToken,
      order,
      payment,
      input.crmVersion,
      log,
      input.dryRun
    );
  }

  log(`\n--- Phase 2: Update allocations with amounts ---`);
  const allocationState: AllocationState = {
    totalValidPaymentAmountSoFar: 0,
    globalAllocatedSoFarPerItem: new Array(order.productItemIds.length).fill(0),
  };

  for (const [i, payment] of payments.entries()) {
    await updatePayment(
      input.leadId,
      input.crmToken,
      order,
      payment,
      i,
      payments.length,
      input.crmVersion,
      log,
      input.dryRun,
      allocationState
    );
  }

  log(`\n✓ Done. Updated ${payments.length} payment(s) for lead ${input.leadId}`);
  log(`Remaining: ${order.remaining}`);
}
