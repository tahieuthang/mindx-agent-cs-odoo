import { vi, describe, beforeEach, it, expect } from "vitest";

const { mockCallAgent, executeKwMock } = vi.hoisted(() => ({
  mockCallAgent: vi.fn(),
  executeKwMock: vi.fn(),
}));

vi.mock("../../api-server/src/agent/agent-cli.js", () => ({
  callAgentHeadless: (...args: unknown[]) => mockCallAgent(...args) as Promise<string>,
}));

vi.mock("../../api-server/src/utils/logger.js", () => ({
  logger: {
    logState: vi.fn().mockResolvedValue(undefined),
    info: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("odoo-auto-cli/src/helpers.js", () => ({
  executeKw: (...args: unknown[]) => executeKwMock(...args),
}));

describe("analyzeNode", () => {
  beforeEach(() => {
    mockCallAgent.mockReset();
    executeKwMock.mockReset();
    executeKwMock.mockImplementation(async (model: string, method: string) => {
      if (model === "helpdesk.stage" && method === "search_read") {
        return [{ id: 99, name: "In progress" }];
      }
      if (model === "helpdesk.ticket" && method === "write") {
        return true;
      }
      return [];
    });
  });

  it("returns classification and payload when allocation is valid", async () => {
    mockCallAgent.mockResolvedValue(
      JSON.stringify({
        needsAllocation: true,
        templateName: "t1",
        confidence: 85,
        summary: "sum",
      }),
    );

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
    expect(executeKwMock).toHaveBeenCalledWith(
      "helpdesk.ticket",
      "write",
      expect.anything(),
    );
  });

  it("forces skip on low confidence", async () => {
    mockCallAgent.mockResolvedValue(
      JSON.stringify({
        needsAllocation: true,
        templateName: "t2",
        confidence: 40,
      }),
    );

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
    expect(executeKwMock).not.toHaveBeenCalled();
  });

  it("turns off allocation when crmId is missing", async () => {
    mockCallAgent.mockResolvedValue(
      JSON.stringify({
        needsAllocation: true,
        templateName: "t3",
        confidence: 90,
      }),
    );

    const { analyzeNode } = await import("../../api-server/src/nodes/analyze.js");
    const result = await analyzeNode({
      ticketId: 3,
      ticketName: "N3",
      crmId: null,
      content: "content",
    } as any);

    expect(result.needsAllocation).toBe(false);
    expect(result.payload).toEqual({});
    expect(executeKwMock).toHaveBeenCalledWith(
      "helpdesk.ticket",
      "write",
      expect.anything(),
    );
  });

  it("returns fallback values when model output is invalid json", async () => {
    mockCallAgent.mockResolvedValue("not-json");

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
    expect(executeKwMock).not.toHaveBeenCalled();
  });
});
