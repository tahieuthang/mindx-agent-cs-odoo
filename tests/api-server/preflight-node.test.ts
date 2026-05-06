import { vi, describe, beforeEach, it, expect } from "vitest";
import { preflightNode } from "../../api-server/src/nodes/preflight.js";
import { executeKw } from 'odoo-auto-cli/dist/helpers.js';

vi.mock("odoo-auto-cli/dist/helpers.js", () => ({
  executeKw: vi.fn(),
}));

const executeKwMock = vi.mocked(executeKw);

describe("preflightNode", () => {
  const originalStageKeyword = process.env.PREFLIGHT_STAGE_KEYWORD;
  const originalAuthorKeywords = process.env.PREFLIGHT_BOT_AUTHOR_KEYWORDS;

  beforeEach(() => {
    executeKwMock.mockReset();
    if (originalStageKeyword === undefined) {
      delete process.env.PREFLIGHT_STAGE_KEYWORD;
    } else {
      process.env.PREFLIGHT_STAGE_KEYWORD = originalStageKeyword;
    }

    if (originalAuthorKeywords === undefined) {
      delete process.env.PREFLIGHT_BOT_AUTHOR_KEYWORDS;
    } else {
      process.env.PREFLIGHT_BOT_AUTHOR_KEYWORDS = originalAuthorKeywords;
    }
  });

  it("skips when stage name does not include New", async () => {
    executeKwMock.mockResolvedValueOnce([{ id: 1, stage_id: [10, "In Progress"] }]);

    const result = await preflightNode({ ticketId: 1 } as any);

    expect(result.preflightSkipped).toBe(true);
    expect(result.result).toContain("not New");
    expect(executeKwMock).toHaveBeenCalledTimes(1);
  });

  it("continues when latest comment/email is from OdooBot", async () => {
    executeKwMock
      .mockResolvedValueOnce([{ id: 1, stage_id: [2, "New"] }])
      .mockResolvedValueOnce([
        { id: 20, author_id: [1, "OdooBot"], message_type: "comment" },
        { id: 19, author_id: [3, "Customer"], message_type: "email" },
      ]);

    const result = await preflightNode({ ticketId: 2 } as any);

    expect(result.preflightSkipped).toBe(false);
    expect(executeKwMock).toHaveBeenCalledTimes(2);
  });

  it("supports custom preflight stage keyword from env", async () => {
    process.env.PREFLIGHT_STAGE_KEYWORD = "incoming";
    executeKwMock.mockResolvedValueOnce([{ id: 1, stage_id: [2, "Incoming Queue"] }]);
    executeKwMock.mockResolvedValueOnce([]);

    const result = await preflightNode({ ticketId: 7 } as any);

    expect(result.preflightSkipped).toBe(false);
  });

  it("continues when latest comment/email is from automation service account", async () => {
    executeKwMock
      .mockResolvedValueOnce([{ id: 1, stage_id: [2, "New"] }])
      .mockResolvedValueOnce([
        { id: 20, author_id: [1, "Hà Thanh Tùng"], message_type: "comment" },
        { id: 19, author_id: [3, "Customer"], message_type: "email" },
      ]);

    const result = await preflightNode({ ticketId: 6 } as any);

    expect(result.preflightSkipped).toBe(false);
  });

  it("continues when only notifications are present", async () => {
    executeKwMock
      .mockResolvedValueOnce([{ id: 1, stage_id: [2, "new ticket"] }])
      .mockResolvedValueOnce([
        { id: 19, author_id: [5, "Human"], message_type: "notification" },
      ]);

    const result = await preflightNode({ ticketId: 3 } as any);

    expect(result.preflightSkipped).toBe(false);
  });

  it("skips when latest comment/email is from human", async () => {
    executeKwMock
      .mockResolvedValueOnce([{ id: 1, stage_id: [2, "New"] }])
      .mockResolvedValueOnce([
        { id: 30, author_id: [5, "Support Agent"], message_type: "comment" },
        { id: 29, author_id: [1, "OdooBot"], message_type: "comment" },
      ]);

    const result = await preflightNode({ ticketId: 4 } as any);

    expect(result.preflightSkipped).toBe(true);
    expect(result.result).toContain("latest chatter message is not OdooBot");
  });

  it("supports custom bot author keywords from env", async () => {
    process.env.PREFLIGHT_BOT_AUTHOR_KEYWORDS = "automation bot,system worker";
    executeKwMock
      .mockResolvedValueOnce([{ id: 1, stage_id: [2, "New"] }])
      .mockResolvedValueOnce([
        { id: 30, author_id: [5, "System Worker"], message_type: "comment" },
      ]);

    const result = await preflightNode({ ticketId: 8 } as any);

    expect(result.preflightSkipped).toBe(false);
  });

  it("continues when mail.message read fails", async () => {
    executeKwMock.mockResolvedValueOnce([{ id: 1, stage_id: [2, "New"] }]);
    executeKwMock.mockRejectedValueOnce(new Error("access denied"));

    const result = await preflightNode({ ticketId: 5 } as any);

    expect(result.preflightSkipped).toBe(false);
  });
});
