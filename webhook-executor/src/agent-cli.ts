import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AGENT_TIMEOUT_MS = 300_000; // 5m timeout
const AGENT_NAME = process.env.AGENT_NAME || "opencode";

/**
 * Executes a local CLI agent completely headless.
 * Adapted from api-server/src/agent/agent-cli.ts for the executor use case.
 *
 * @param prompt Full prompt string (system + user instruction)
 * @returns Raw text output from the CLI agent
 */
export async function callAgentHeadless(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const projectRoot = path.resolve(__dirname, "../../");

    const tmpDir = path.resolve(__dirname, "../tmp");
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    // Choose argument syntax based on CLI tool
    const args =
      AGENT_NAME === "codex"
        ? ["exec", "-"]
        : AGENT_NAME === "opencode"
          ? ["run", "--dangerously-skip-permissions", prompt]
          : ["--force", "--output-format", "stream-json", "-p", prompt];

    console.log(`\n[Agent CLI] Spawning ${AGENT_NAME} in headless mode...`);

    const isAgentCli = AGENT_NAME !== "codex" && AGENT_NAME !== "opencode";

    const child = execFile(AGENT_NAME, args, {
      timeout: AGENT_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      cwd: projectRoot,
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Agent CLI error: ${error.message}${stderr ? ` | stderr: ${stderr}` : ""}`));
        return;
      }

      if (isAgentCli) {
        // stream-json: content lives in assistant events
        let assistantText = "";
        for (const line of stdout.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const ev = JSON.parse(trimmed) as Record<string, unknown>;
            if (ev.type === "assistant" && "model_call_id" in ev) {
              type ContentBlock = { type: string; text: string };
              const msg = ev.message as { content?: ContentBlock[] } | undefined;
              const text = msg?.content?.find((c) => c.type === "text")?.text ?? "";
              if (text) assistantText = text;
            } else if (ev.type === "result" && typeof ev.result === "string" && ev.result) {
              assistantText = ev.result;
            }
          } catch { /* not a JSON event line */ }
        }
        resolve(assistantText.trim());
      } else {
        // codex / opencode: plain text output
        resolve(stdout.trim());
      }
    });

    if (isAgentCli) {
      // Filter stream-json events — only print meaningful progress
      let lineBuffer = "";
      child.stdout?.on("data", (chunk: Buffer | string) => {
        lineBuffer += chunk.toString();
        const lines = lineBuffer.split("\n");
        lineBuffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            printAgentEvent(JSON.parse(trimmed) as Record<string, unknown>);
          } catch { /* non-JSON line */ }
        }
      });
    } else {
      child.stdout?.on("data", (data: Buffer | string) => process.stdout.write(data));
    }
    child.stderr?.on("data", (data: Buffer | string) => process.stderr.write(data));

    child.on("error", (err) => {
      reject(new Error(`Failed to spawn agent: ${err.message}. Is '${AGENT_NAME}' installed locally?`));
    });

    if (AGENT_NAME === "codex") {
      child.stdin?.write(prompt);
      child.stdin?.end();
    } else {
      child.stdin?.end();
    }
  });
}

/**
 * Prints a human-readable summary of a stream-json event.
 * Skips token-level deltas to avoid flooding the console.
 */
function printAgentEvent(event: Record<string, unknown>): void {
  const type = event.type as string;
  const subtype = event.subtype as string;

  if (type === "system" && subtype === "init") {
    const model = event.model as string | undefined;
    if (model) process.stdout.write(`  [Agent] model: ${model}\n`);

  } else if (type === "thinking" && subtype === "summary") {
    const text = (event.text as string | undefined)?.trim();
    if (text) process.stdout.write(`  [Agent] ${text.slice(0, 120)}${text.length > 120 ? "…" : ""}\n`);

  } else if (type === "tool_call" && subtype === "started") {
    const tc = event.tool_call as Record<string, Record<string, unknown>> | undefined;
    const toolType = tc ? Object.keys(tc)[0] : "tool";
    const args = tc?.[toolType]?.args as Record<string, unknown> | undefined;
    const detail = args?.path ?? args?.command ?? args?.query ?? "";
    process.stdout.write(`  [Agent] → ${toolType}${detail ? `: ${String(detail).slice(0, 80)}` : ""}\n`);

  } else if (type === "result") {
    const ms = event.duration_ms as number | undefined;
    process.stdout.write(`  [Agent] done${ms ? ` (${ms}ms)` : ""}\n`);
  }
}
