import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ["./tests/setup-tests.ts"],
    alias: {
      "odoo-auto-cli": path.resolve(__dirname, "./odoo-auto-cli"),
      "allocation-cli": path.resolve(__dirname, "./allocation-cli"),
      "api-server": path.resolve(__dirname, "./api-server"),
      "@langchain/langgraph": path.resolve(__dirname, "./api-server/node_modules/@langchain/langgraph"),
      "@langchain/openai": path.resolve(__dirname, "./api-server/node_modules/@langchain/openai")
    }
  },
});
