import { crawlNode } from "../../api-server/src/nodes/crawl.js";
import { executeKw, extractCrmIds, stripHtml } from 'odoo-auto-cli/dist/helpers.js';

const getLeadIdsByPhoneMock = vi.hoisted(() => vi.fn());

vi.mock("odoo-auto-cli/dist/helpers.js", () => ({
  executeKw: vi.fn(),
  extractCrmIds: vi.fn(),
  stripHtml: vi.fn(),
  extractPhoneNumbers: vi.fn().mockReturnValue([]),
}));
vi.mock("allocation-cli/dist/lib/getLeadId.js", () => ({
  getLeadIdsByPhone: getLeadIdsByPhoneMock,
}));

const executeKwMock = vi.mocked(executeKw);
const extractCrmIdsMock = vi.mocked(extractCrmIds);
const stripHtmlMock = vi.mocked(stripHtml);

describe("crawlNode", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns mapped ticket data", async () => {
    executeKwMock.mockResolvedValue([{ id: 101, name: "T1", description: "<p>x</p>", partner_id: [1, "P1"] }]);
    stripHtmlMock.mockReturnValue("x");
    extractCrmIdsMock.mockReturnValue(["68a1c5dc2c6d2e0012ab34cd"]);

    const result = await crawlNode({ ticketId: 101 } as any);

    expect(result).toEqual({
      ticketName: "T1",
      content: "x",
      crmIds: ["68a1c5dc2c6d2e0012ab34cd"],
    });
  });

  it("uses empty marker when description missing", async () => {
    executeKwMock.mockResolvedValue([{ id: 102, name: "T2", description: "", partner_id: null }]);
    extractCrmIdsMock.mockReturnValue([]);

    const result = await crawlNode({ ticketId: 102 } as any);

    expect(stripHtmlMock).not.toHaveBeenCalled();
    expect(result).toEqual({ ticketName: "T2", content: "(empty)", crmIds: [] });
  });

  it("falls back to null crmId when phone lookup throws", async () => {
    executeKwMock.mockResolvedValue([
      { id: 103, name: "T3", description: "Sdt 84991234567", partner_id: null },
    ]);
    stripHtmlMock.mockReturnValue("Sdt 84991234567");
    extractCrmIdsMock.mockReturnValue([]);
    const helpers = await import("odoo-auto-cli/dist/helpers.js");
    vi.mocked(helpers.extractPhoneNumbers).mockReturnValue(["+84991234567"]);
    getLeadIdsByPhoneMock.mockRejectedValue(new Error("crm timeout"));

    const result = await crawlNode({ ticketId: 103 } as any);

    expect(result).toEqual({ ticketName: "T3", content: "Sdt [HIDDEN_PHONE]", crmIds: [] });
  });

  it("throws when ticket not found", async () => {
    executeKwMock.mockResolvedValue([]);

    await expect(crawlNode({ ticketId: 404 } as any)).rejects.toThrow("Ticket #404 not found in Odoo");
  });
});
