import { crawlNode } from "../../api-server/src/nodes/crawl.js";
import { executeKw, extractCrmId, stripHtml } from "odoo-auto-cli/src/helpers.js";

jest.mock("odoo-auto-cli/src/helpers.js", () => ({
  executeKw: jest.fn(),
  extractCrmId: jest.fn(),
  stripHtml: jest.fn(),
}));

const executeKwMock = executeKw as jest.MockedFunction<typeof executeKw>;
const extractCrmIdMock = extractCrmId as jest.MockedFunction<typeof extractCrmId>;
const stripHtmlMock = stripHtml as jest.MockedFunction<typeof stripHtml>;

describe("crawlNode", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns mapped ticket data", async () => {
    executeKwMock.mockResolvedValue([{ id: 101, name: "T1", description: "<p>x</p>", partner_id: [1, "P1"] }]);
    stripHtmlMock.mockReturnValue("x");
    extractCrmIdMock.mockReturnValue("68a1c5dc2c6d2e0012ab34cd");

    const result = await crawlNode({ ticketId: 101 } as any);

    expect(result).toEqual({
      ticketName: "T1",
      content: "x",
      crmId: "68a1c5dc2c6d2e0012ab34cd",
    });
  });

  it("uses empty marker when description missing", async () => {
    executeKwMock.mockResolvedValue([{ id: 102, name: "T2", description: "", partner_id: null }]);
    extractCrmIdMock.mockReturnValue(null);

    const result = await crawlNode({ ticketId: 102 } as any);

    expect(stripHtmlMock).not.toHaveBeenCalled();
    expect(result).toEqual({ ticketName: "T2", content: "(empty)", crmId: null });
  });

  it("throws when ticket not found", async () => {
    executeKwMock.mockResolvedValue([]);

    await expect(crawlNode({ ticketId: 404 } as any)).rejects.toThrow("Ticket #404 not found in Odoo");
  });
});
