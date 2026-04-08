import { StateGraph, START, END } from "@langchain/langgraph";
import { TicketState } from "./state.js";
import { getCheckpointer } from "./checkpointer.js";
import { crawlNode } from "./nodes/crawl.js";
import { analyzeNode } from "./nodes/analyze.js";
import { autoAllocationNode } from "./nodes/autoAllocation.js";
import { reviewNode } from "./nodes/review.js";
import { executeNode } from "./nodes/execute.js";
import { changeStageNode } from "./nodes/changeStage.js";

export async function buildGraph() {
  const checkpointer = await getCheckpointer();

  const builder = new StateGraph(TicketState)
    .addNode("crawl", crawlNode)
    .addNode("analyze", analyzeNode)
    .addNode("auto_allocation", autoAllocationNode)
    .addNode("review", reviewNode)
    .addNode("execute", executeNode)
    .addNode("change_stage", changeStageNode)
    .addEdge(START, "crawl")
    .addEdge("crawl", "analyze")
    .addEdge("analyze", "auto_allocation")
    .addEdge("auto_allocation", "review")
    .addEdge("review", "execute")
    .addEdge("execute", "change_stage")
    .addEdge("change_stage", END);

  const graph = builder.compile({ checkpointer });

  console.log("LangGraph compiled with 6 nodes successfully");
  return graph;
}
