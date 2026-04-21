import { ChatOpenAI } from "@langchain/openai";

export const analyzeModel = new ChatOpenAI({
  model: "gpt-5-2",
  modelKwargs: { reasoning_effort: "high" },
});
