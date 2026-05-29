import { Annotation } from "@langchain/langgraph";

export const TicketState = Annotation.Root({
  ticketId: Annotation<number>,
  preflightSkipped: Annotation<boolean>,
  ticketName: Annotation<string>,
  content: Annotation<string>,
  crmIds: Annotation<string[]>,
  crmRemaining: Annotation<number | null>,
  
  /** Whether the AI decided allocation must run */
  needsAllocation: Annotation<boolean>,
  
  /** Template file name to use (empty string if no reply needed) */
  templateName: Annotation<string>,
  
  confidence: Annotation<number>,
  payload: Annotation<Record<string, unknown>>,
  isApproved: Annotation<boolean>,
  emailSent: Annotation<boolean>,
  result: Annotation<string>,
  agentSummary: Annotation<string>,
  trendTags: Annotation<string[]>,
  studentContext: Annotation<string | undefined>,
});

export type TicketStateType = typeof TicketState.State;
