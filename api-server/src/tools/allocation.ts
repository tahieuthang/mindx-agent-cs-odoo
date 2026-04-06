import { getOrder, resetPayment, updatePayment, tryReadCrmToken } from './allocation-core.js';

export async function allocatePayments(leadId: string): Promise<{ success: boolean; paymentsProcessed?: number; remaining?: number; error?: string }> {
  try {
    const crmToken = tryReadCrmToken();
    if (!crmToken) throw new Error('CRM token not found in env');

    const crmVersion = 'v2';
    const order = await getOrder(leadId, crmToken, crmVersion);
    const { payments } = order;

    if (payments.length === 0) {
      return { success: true, paymentsProcessed: 0, remaining: order.remaining };
    }

    // Phase 1: Reset all allocations to zero
    for (const payment of payments) {
      await resetPayment(leadId, crmToken, order, payment, crmVersion, () => {});
    }

    // Phase 2: Update allocations
    for (let i = 0; i < payments.length; i++) {
      await updatePayment(leadId, crmToken, order, payments[i], i, payments.length, crmVersion, () => {});
    }

    // Optionally re-fetch to get accurate remaining
    const finalOrder = await getOrder(leadId, crmToken, crmVersion);

    return { success: true, paymentsProcessed: payments.length, remaining: finalOrder.remaining };
  } catch (err: any) {
    return { success: false, error: err.message || String(err) };
  }
}
