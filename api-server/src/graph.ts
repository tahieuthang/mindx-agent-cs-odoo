import { StateGraph, START, END } from "@langchain/langgraph";
import { TicketState } from "./state.js";
import { getCheckpointer } from "./checkpointer.js";
import { preflightNode } from "./nodes/preflight.js";
import { crawlNode } from "./nodes/crawl.js";
import { contextInjectorNode } from "./nodes/contextInjector.js";
import { analyzeNode } from "./nodes/analyze.js";
// autoAllocationNode removed — allocation is now handled by the headless Agent CLI
import { humanCheck } from "./nodes/humanCheck.js";
import { sendMail } from "./nodes/sendMail.js";
import { markSolved } from "./nodes/markSolved.js";
import { markNew } from "./nodes/markNew.js";
import { notifySlackNode } from "./nodes/notifySlack.js";
import { markInProgressNode } from "./nodes/markInProgress.js";
const tet = 1;
export async function buildGraph() {
  const checkpointer = await getCheckpointer();

  const builder = new StateGraph(TicketState)
    .addNode("preflight", preflightNode)
    .addNode("crawl", crawlNode)
    .addNode("context_injector", contextInjectorNode)
    .addNode("analyze", analyzeNode)
    .addNode("notify_slack", notifySlackNode)
    .addNode("mark_in_progress", markInProgressNode)
    .addNode("human_check", humanCheck)
    .addNode("send_mail", sendMail)
    .addNode("mark_solved", markSolved)
    .addNode("mark_new", markNew)
    .addEdge(START, "preflight")
    .addConditionalEdges("preflight", (state) => (state.preflightSkipped ? "end" : "crawl"), {
      end: END,
      crawl: "crawl",
    })
    .addEdge("crawl", "context_injector")
    .addEdge("context_injector", "analyze")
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
    .addEdge("notify_slack", "human_check")
    .addConditionalEdges("human_check", (state) => (state.isApproved ? "send_mail" : "mark_new"), {
      send_mail: "send_mail",
      mark_new: "mark_new"
    })
    .addConditionalEdges("send_mail", (state) => {
      if (!state.emailSent) {
        console.log(`\n[Graph ${state.ticketId}] Email not sent — skipping markSolved`);
        return "mark_new";
      }
      return "mark_solved";
    }, {
      mark_solved: "mark_solved",
      mark_new: "mark_new",
    })
    .addEdge("mark_solved", END)
    .addEdge("mark_new", END);

  const graph = builder.compile({ checkpointer });

  console.log("LangGraph compiled with 9 nodes successfully");
  return graph;
}
