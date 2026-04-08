import { notifySlackNode } from "../../api-server/src/nodes/notifySlack.js";

describe("notifySlackNode", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("skips when slack env is missing", async () => {
    delete process.env.SLACK_BOT_TOKEN;
    delete process.env.SLACK_CHANNEL_ID;

    const result = await notifySlackNode({ ticketId: 1 } as any);

    expect(result).toEqual({});
  });

  it("posts to slack when env is present", async () => {
    process.env.SLACK_BOT_TOKEN = "x";
    process.env.SLACK_CHANNEL_ID = "C1";
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    } as any);

    const result = await notifySlackNode({
      ticketId: 2,
      agentSummary: "summary",
      templateName: "template-a",
    } as any);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(result).toEqual({});
  });

  it("handles fetch exception safely", async () => {
    process.env.SLACK_BOT_TOKEN = "x";
    process.env.SLACK_CHANNEL_ID = "C1";
    global.fetch = jest.fn().mockRejectedValue(new Error("network"));

    const result = await notifySlackNode({ ticketId: 3, templateName: "t" } as any);

    expect(result).toEqual({});
  });
});
