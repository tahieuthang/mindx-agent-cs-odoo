import { vi, describe, beforeEach, it, expect } from "vitest";

const { mockInvoke } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
}));

vi.mock("@langchain/openai", () => {
  return {
    ChatOpenAI: class {
      invoke = mockInvoke;
    }
  };
});

describe("analyzeNode", () => {
  beforeEach(() => {
    mockInvoke.mockReset();
  });

  it("returns classification and payload when allocation is valid", async () => {
    mockInvoke.mockResolvedValue({
      content: JSON.stringify({
        needsAllocation: true,
        templateName: "t1",
        confidence: 85,
        summary: "sum",
      }),
    });

    const { analyzeNode } = await import("../../api-server/src/nodes/analyze.js");
    const result = await analyzeNode({
      ticketId: 1,
      ticketName: "N",
      crmId: "68a1c5dc2c6d2e0012ab34cd",
      content: "content",
    } as any);

    expect(result.needsAllocation).toBe(true);
    expect(result.templateName).toBe("t1");
    expect(result.confidence).toBe(85);
    expect(result.payload).toEqual({ leadId: "68a1c5dc2c6d2e0012ab34cd" });
    expect(result.agentSummary).toBe("sum");
  });

  it("forces skip on low confidence", async () => {
    mockInvoke.mockResolvedValue({
      content: JSON.stringify({
        needsAllocation: true,
        templateName: "t2",
        confidence: 40,
      }),
    });

    const { analyzeNode } = await import("../../api-server/src/nodes/analyze.js");
    const result = await analyzeNode({
      ticketId: 2,
      ticketName: "N2",
      crmId: "68a1c5dc2c6d2e0012ab34cd",
      content: "content",
    } as any);

    expect(result.needsAllocation).toBe(false);
    expect(result.templateName).toBe("");
    expect(result.payload).toEqual({});
  });

  it("turns off allocation when crmId is missing", async () => {
    mockInvoke.mockResolvedValue({
      content: JSON.stringify({
        needsAllocation: true,
        templateName: "t3",
        confidence: 90,
      }),
    });

    const { analyzeNode } = await import("../../api-server/src/nodes/analyze.js");
    const result = await analyzeNode({
      ticketId: 3,
      ticketName: "N3",
      crmId: null,
      content: "content",
    } as any);

    expect(result.needsAllocation).toBe(false);
    expect(result.payload).toEqual({});
  });

  it("returns fallback values when model output is invalid json", async () => {
    mockInvoke.mockResolvedValue({ content: "not-json" });

    const { analyzeNode } = await import("../../api-server/src/nodes/analyze.js");
    const result = await analyzeNode({
      ticketId: 4,
      ticketName: "N4",
      crmId: null,
      content: "content",
    } as any);

    expect(result.needsAllocation).toBe(false);
    expect(result.templateName).toBe("");
    expect(result.confidence).toBe(0);
    expect(result.agentSummary).toBe("AI could not generate a summary.");
  });
});
