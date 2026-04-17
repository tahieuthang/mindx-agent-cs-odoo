import { autoAllocationNode } from "../../api-server/src/nodes/autoAllocation.js";
import { readCrmToken, getOrder, resetPayment, updatePayment } from "allocation-cli/src/lib/allocation.js";

vi.mock("allocation-cli/src/lib/allocation.js", () => ({
  readCrmToken: vi.fn(),
  getOrder: vi.fn(),
  resetPayment: vi.fn(),
  updatePayment: vi.fn(),
}));

const readCrmTokenMock = vi.mocked(readCrmToken);
const getOrderMock = vi.mocked(getOrder);
const resetPaymentMock = vi.mocked(resetPayment);
const updatePaymentMock = vi.mocked(updatePayment);

describe("autoAllocationNode", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("skips when allocation is not needed", async () => {
    const result = await autoAllocationNode({ needsAllocation: false } as any);
    expect(result).toEqual({});
  });

  it("skips when leadId is missing", async () => {
    const result = await autoAllocationNode({ needsAllocation: true, payload: {} } as any);
    expect(result).toEqual({});
  });

  it("returns no-payments message", async () => {
    readCrmTokenMock.mockReturnValue("token");
    getOrderMock.mockResolvedValue({ payments: [] } as any);

    const result = await autoAllocationNode({
      needsAllocation: true,
      payload: { leadId: "L1" },
    } as any);

    expect(result).toEqual({ result: "Auto-Allocation: no payments found." });
  });

  it("resets and updates all payments", async () => {
    const order = {
      payments: [
        { id: "p1", amount: 100, status: "PAID" },
        { id: "p2", amount: 200, status: "PAID" },
      ],
      productItemIds: ["i1"],
      productItemPrices: [300],
      remaining: 0,
    };
    readCrmTokenMock.mockReturnValue("token");
    getOrderMock.mockResolvedValue(order as any);
    resetPaymentMock.mockResolvedValue(undefined as any);
    updatePaymentMock.mockResolvedValue("ok" as any);

    const result = await autoAllocationNode({
      needsAllocation: true,
      payload: { leadId: "L2" },
    } as any);

    expect(resetPaymentMock).toHaveBeenCalledTimes(2);
    expect(updatePaymentMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      result: "Auto-Allocation completed for 2 payment(s). Remaining: 0",
      crmRemainingAfterAllocation: 0,
    });
  });

  it("switches allocation.html to pay-not-full.html when remaining > 0", async () => {
    const order = {
      payments: [{ id: "p1", amount: 100, status: "PAID" }],
      productItemIds: ["i1"],
      productItemPrices: [300],
      remaining: 5000,
    };
    readCrmTokenMock.mockReturnValue("token");
    getOrderMock.mockResolvedValue(order as any);
    resetPaymentMock.mockResolvedValue(undefined as any);
    updatePaymentMock.mockResolvedValue("ok" as any);

    const result = await autoAllocationNode({
      needsAllocation: true,
      payload: { leadId: "Lx" },
      templateName: "allocation.html",
    } as any);

    expect(result).toEqual({
      result: "Auto-Allocation completed for 1 payment(s). Remaining: 5000",
      crmRemainingAfterAllocation: 5000,
      templateName: "pay-not-full.html",
    });
  });

  it("returns error message on exception", async () => {
    readCrmTokenMock.mockImplementation(() => {
      throw new Error("token missing");
    });

    const result = await autoAllocationNode({
      needsAllocation: true,
      payload: { leadId: "L3" },
    } as any);

    expect(result).toEqual({ result: "Auto-Allocation error: token missing" });
  });
});
