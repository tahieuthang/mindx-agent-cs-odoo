import { autoAllocationNode } from "../../api-server/src/nodes/autoAllocation.js";
import { readCrmToken, getOrder, resetPayment, updatePayment } from "allocation-cli/src/lib/allocation.js";

jest.mock("allocation-cli/src/lib/allocation.js", () => ({
  readCrmToken: jest.fn(),
  getOrder: jest.fn(),
  resetPayment: jest.fn(),
  updatePayment: jest.fn(),
}));

const readCrmTokenMock = readCrmToken as jest.MockedFunction<typeof readCrmToken>;
const getOrderMock = getOrder as jest.MockedFunction<typeof getOrder>;
const resetPaymentMock = resetPayment as jest.MockedFunction<typeof resetPayment>;
const updatePaymentMock = updatePayment as jest.MockedFunction<typeof updatePayment>;

describe("autoAllocationNode", () => {
  afterEach(() => {
    jest.clearAllMocks();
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
    expect(result).toEqual({ result: "Auto-Allocation completed for 2 payment(s)." });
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
