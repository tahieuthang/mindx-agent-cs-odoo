import { crawlNode } from "../../api-server/src/nodes/crawl.js";
import { executeKw, extractCrmId, stripHtml } from "odoo-auto-cli/src/helpers.js";

const getLeadIdByPhoneMock = vi.hoisted(() => vi.fn());

vi.mock("odoo-auto-cli/src/helpers.js", () => ({
  executeKw: vi.fn(),
  extractCrmId: vi.fn(),
  stripHtml: vi.fn(),
  extractPhoneNumber: vi.fn().mockReturnValue(null),
}));
vi.mock("allocation-cli/src/lib/getLeadId.js", () => ({
  getLeadIdByPhone: getLeadIdByPhoneMock,
}));

const executeKwMock = vi.mocked(executeKw);
const extractCrmIdMock = vi.mocked(extractCrmId);
const stripHtmlMock = vi.mocked(stripHtml);

describe("crawlNode", () => {
  afterEach(() => {
    vi.clearAllMocks();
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

  it("falls back to null crmId when phone lookup throws", async () => {
    executeKwMock.mockResolvedValue([
      { id: 103, name: "T3", description: "Sdt 84991234567", partner_id: null },
    ]);
    stripHtmlMock.mockReturnValue("Sdt 84991234567");
    extractCrmIdMock.mockReturnValue(null);
    const helpers = await import("odoo-auto-cli/src/helpers.js");
    vi.mocked(helpers.extractPhoneNumber).mockReturnValue("+84991234567");
    getLeadIdByPhoneMock.mockRejectedValue(new Error("crm timeout"));

    const result = await crawlNode({ ticketId: 103 } as any);

    expect(result).toEqual({ ticketName: "T3", content: "Sdt 84991234567", crmId: null });
  });

  it("throws when ticket not found", async () => {
    executeKwMock.mockResolvedValue([]);

    await expect(crawlNode({ ticketId: 404 } as any)).rejects.toThrow("Ticket #404 not found in Odoo");
  });
});
