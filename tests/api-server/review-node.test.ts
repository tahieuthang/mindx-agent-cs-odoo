import { vi, describe, afterEach, it, expect } from "vitest";
import { reviewNode } from "../../api-server/src/nodes/review.js";
import { interrupt } from "@langchain/langgraph";

vi.mock("@langchain/langgraph", () => ({
  interrupt: vi.fn(),
}));

const interruptMock = vi.mocked(interrupt);

describe("reviewNode", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("auto approves when no template is proposed", async () => {
    const result = await reviewNode({ ticketId: 1, templateName: "" } as any);
    expect(interruptMock).not.toHaveBeenCalled();
    expect(result).toEqual({ isApproved: true });
  });

  it("uses interrupt response object", async () => {
    interruptMock.mockReturnValue({ isApproved: true } as any);

    const result = await reviewNode({
      ticketId: 2,
      ticketName: "T",
      templateName: "template-a",
      confidence: 88,
    } as any);

    expect(result).toEqual({ isApproved: true });
  });

  it("supports boolean interrupt response", async () => {
    interruptMock.mockReturnValue(false as any);

    const result = await reviewNode({
      ticketId: 3,
      ticketName: "T",
      templateName: "template-b",
      confidence: 70,
    } as any);

    expect(result).toEqual({ isApproved: false });
  });
});
