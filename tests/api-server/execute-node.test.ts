import { executeNode } from "../../api-server/src/nodes/execute.js";
import { executeKw, loadTemplate } from "odoo-auto-cli/src/helpers.js";

jest.mock("odoo-auto-cli/src/helpers.js", () => ({
  executeKw: jest.fn(),
  loadTemplate: jest.fn(),
}));

const executeKwMock = executeKw as jest.MockedFunction<typeof executeKw>;
const loadTemplateMock = loadTemplate as jest.MockedFunction<typeof loadTemplate>;

describe("executeNode", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("skips when template is empty", async () => {
    const result = await executeNode({ templateName: "" } as any);
    expect(result).toEqual({});
  });

  it("returns rejection message when not approved", async () => {
    const result = await executeNode({
      ticketId: 1,
      templateName: "x",
      isApproved: false,
      result: "prev",
    } as any);

    expect(result).toEqual({ result: "prev | Email rejected by human" });
  });

  it("sends email on approved state", async () => {
    loadTemplateMock.mockReturnValue("<p>body</p>");
    executeKwMock.mockResolvedValueOnce(10 as any).mockResolvedValueOnce(true as any);

    const result = await executeNode({
      ticketId: 2,
      templateName: "welcome",
      isApproved: true,
      result: "",
    } as any);

    expect(executeKwMock).toHaveBeenNthCalledWith(1, "mail.compose.message", "create", [
      [
        {
          model: "helpdesk.ticket",
          res_ids: [2],
          body: "<p>body</p>",
          composition_mode: "comment",
          message_type: "comment",
        },
      ],
    ]);
    expect(executeKwMock).toHaveBeenNthCalledWith(2, "mail.compose.message", "action_send_mail", [[10]]);
    expect(result).toEqual({ result: 'Template "welcome" sent' });
  });

  it("returns error in result when send fails", async () => {
    loadTemplateMock.mockReturnValue("<p>body</p>");
    executeKwMock.mockRejectedValue(new Error("send failed"));

    const result = await executeNode({
      ticketId: 3,
      templateName: "welcome",
      isApproved: true,
      result: "prev",
    } as any);

    expect(result).toEqual({ result: "prev | Email error: send failed" });
  });
});
