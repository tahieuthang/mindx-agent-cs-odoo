import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getAnalyzeSystemPrompt } from "./prompt.js";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AGENT_TIMEOUT_MS = 300000; // 5m timeout (increased for headless execution)
const AGENT_NAME = process.env.AGENT_NAME || "agent";
const MODEL = process.env.MODEL || "gpt-5.4";

/**
 * Executes a local CLI agent completely headless without relying on OpenAI APIs.
 * 
 * @param odooContent Ticket details as a string
 * @returns JSON string emitted by the CLI agent
 */
export async function callAgentHeadless(odooContent: string): Promise<string> {
  const systemPrompt = await getAnalyzeSystemPrompt();
  const prompt = `${systemPrompt}\n\n---\nClassify the following ticket content. Reply ONLY with a JSON object, no other text:\n\n${odooContent.slice(0, 4000)}`;

  return new Promise((resolve, reject) => {
    // Project root is typically mindx-agent-cs-odoo-1.0.0
    const projectRoot = path.resolve(__dirname, "../../../");

    const tmpDir = path.resolve(__dirname, "../tmp");
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    const schemaPath = path.resolve(tmpDir, ".codex_schema.json");
    if (AGENT_NAME === "codex") {
      fs.writeFileSync(schemaPath, JSON.stringify({
        type: "object",
        properties: {
          needsAllocation: { type: "boolean" },
          templateName: { type: "string" },
          confidence: { type: "number" },
          summary: { type: "string" },
          trendTags: {
            type: "array",
            items: {
              type: "string"
            }
          }
        },
        required: ["needsAllocation", "templateName", "confidence", "summary", "trendTags"],
        additionalProperties: false
      }));
    }

    // Choose argument syntax based on CLI tool (codex uses 'exec' with stdin, others uses '-p')
    // Added '--tools' or similar if codex requires it to run commands (assuming codex exec allows it)
    const args =
      AGENT_NAME === "codex"
        ? ["exec", "--output-schema", schemaPath, "-"]
        : AGENT_NAME === "opencode"
        ? ["run", "--dangerously-skip-permissions", prompt]
        : ["-f", "-p", prompt];

    console.log(`\n[Agent CLI] Spawning ${AGENT_NAME} in headless mode...`);

    const child = execFile(AGENT_NAME, args, {
      timeout: AGENT_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      cwd: projectRoot,
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Agent CLI error: ${error.message}${stderr ? ` | stderr: ${stderr}` : ""}`));
        return;
      }

      // Parse Agent CLI output to strip markdown blocks
      let raw = stdout.trim();
      const jsonBlockMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
      let jsonStr = jsonBlockMatch ? (jsonBlockMatch[1]?.trim() || raw) : raw;

      // Extract raw JSON if it's deeply nested inside generic text
      if (!jsonBlockMatch && !jsonStr.startsWith("{")) {
        const objectMatch = jsonStr.match(/\{[\s\S]*\}/);
        if (objectMatch) jsonStr = objectMatch[0];
      }

      resolve(jsonStr);
    });

    // Stream output to parent console for debugging real-time analysis
    child.stdout?.on("data", (data) => process.stdout.write(data));
    child.stderr?.on("data", (data) => process.stderr.write(data));

    child.on("error", (err) => {
      reject(new Error(`Failed to spawn agent: ${err.message}. Is '${AGENT_NAME}' installed locally?`));
    });

    if (AGENT_NAME === "codex") {
      child.stdin?.write(prompt);
      child.stdin?.end();
    } else {
      // opencode and others block if stdin is open, so we must close it
      child.stdin?.end();
    }
  });
}
