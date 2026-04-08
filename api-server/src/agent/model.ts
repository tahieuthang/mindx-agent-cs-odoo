import { ChatOpenAI } from "@langchain/openai";

export const analyzeModel = new ChatOpenAI({
  model: "gpt-5-nano",
  modelKwargs: { reasoning_effort: "high" },
});
