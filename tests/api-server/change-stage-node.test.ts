import { changeStageNode } from "../../api-server/src/nodes/changeStage.js";
import { executeKw } from "odoo-auto-cli/src/helpers.js";

jest.mock("odoo-auto-cli/src/helpers.js", () => ({
  executeKw: jest.fn(),
}));

const executeKwMock = executeKw as jest.MockedFunction<typeof executeKw>;

describe("changeStageNode", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("skips when template is missing or not approved", async () => {
    expect(await changeStageNode({ templateName: "", isApproved: true } as any)).toEqual({});
    expect(await changeStageNode({ templateName: "t", isApproved: false } as any)).toEqual({});
  });

  it("returns message when Solved stage not found", async () => {
    executeKwMock.mockResolvedValueOnce([] as any);

    const result = await changeStageNode({
      ticketId: 1,
      templateName: "t",
      isApproved: true,
      result: "prev",
    } as any);

    expect(result).toEqual({ result: 'prev | Not found stage "Solved" in Odoo system.' });
  });

  it("changes stage successfully", async () => {
    executeKwMock.mockResolvedValueOnce([{ id: 99 }] as any).mockResolvedValueOnce(true as any);

    const result = await changeStageNode({
      ticketId: 2,
      templateName: "t",
      isApproved: true,
      result: "",
    } as any);

    expect(result).toEqual({ result: "Stage changed to Solved" });
  });

  it("returns failed message when write returns false", async () => {
    executeKwMock.mockResolvedValueOnce([{ id: 99 }] as any).mockResolvedValueOnce(false as any);

    const result = await changeStageNode({
      ticketId: 3,
      templateName: "t",
      isApproved: true,
      result: "prev",
    } as any);

    expect(result).toEqual({ result: "prev | Failed to change stage" });
  });

  it("returns error message on exception", async () => {
    executeKwMock.mockRejectedValue(new Error("rpc error"));

    const result = await changeStageNode({
      ticketId: 4,
      templateName: "t",
      isApproved: true,
      result: "",
    } as any);

    expect(result).toEqual({ result: "Change stage error: rpc error" });
  });
});
