import { StateGraph, START, END } from "@langchain/langgraph";
import { TicketState } from "./state.js";
import { getCheckpointer } from "./checkpointer.js";
import { preflightNode } from "./nodes/preflight.js";
import { crawlNode } from "./nodes/crawl.js";
import { analyzeNode } from "./nodes/analyze.js";
// autoAllocationNode removed — allocation is now handled by the headless Agent CLI
import { reviewNode } from "./nodes/review.js";
import { executeNode } from "./nodes/execute.js";
import { changeStageNode } from "./nodes/changeStage.js";
import { notifySlackNode } from "./nodes/notifySlack.js";
import { markInProgressNode } from "./nodes/markInProgress.js";

export async function buildGraph() {
  const checkpointer = await getCheckpointer();

  const builder = new StateGraph(TicketState)
    .addNode("preflight", preflightNode)
    .addNode("crawl", crawlNode)
    .addNode("analyze", analyzeNode)
    .addNode("notify_slack", notifySlackNode)
    .addNode("mark_in_progress", markInProgressNode)
    .addNode("review", reviewNode)
    .addNode("execute", executeNode)
    .addNode("change_stage", changeStageNode)
    .addEdge(START, "preflight")
    .addConditionalEdges("preflight", (state) => (state.preflightSkipped ? "end" : "crawl"), {
      end: END,
      crawl: "crawl",
    })
    .addEdge("crawl", "analyze")
    .addConditionalEdges("analyze", (state) => {
      if (state.confidence < 70 || !state.templateName) {
        console.log(`\n[Graph ${state.ticketId}] Early exit: Confidence=${state.confidence}%, Template=${state.templateName}`);
        return "end";
      }
      return "mark_in_progress";
    }, {
      end: END,
      mark_in_progress: "mark_in_progress",
    })
    .addEdge("mark_in_progress", "notify_slack")
    .addEdge("notify_slack", "review")
    .addEdge("review", "execute")
    .addEdge("execute", "change_stage")
    .addEdge("change_stage", END);

  const graph = builder.compile({ checkpointer });

  console.log("LangGraph compiled with 8 nodes successfully");
  return graph;
}
