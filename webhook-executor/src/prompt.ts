import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Builds a skill manifest by reading only the YAML frontmatter (name + description)
 * from each SKILL.md under .opencode/skills/<skill-name>/SKILL.md.
 *
 * The Agent CLI has filesystem access and will read the full SKILL.md itself
 * when it decides a skill is needed — we only provide the index here.
 */
function buildSkillManifest(): string {
  const projectRoot = path.resolve(__dirname, "../../");
  const agentSkillsRoot = path.join(projectRoot, ".opencode/skills");

  if (!fs.existsSync(agentSkillsRoot)) return "(none)";

  const skillDirs = fs.readdirSync(agentSkillsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const entries: string[] = [];
  for (const dir of skillDirs) {
    const skillFile = path.join(agentSkillsRoot, dir, "SKILL.md");
    if (!fs.existsSync(skillFile)) continue;

    const raw = fs.readFileSync(skillFile, "utf-8");

    // Extract name and description from YAML frontmatter (--- ... ---)
    const nameMatch = raw.match(/^name:\s*(.+)$/m);
    const descMatch = raw.match(/^description:\s*(.+)$/m);
    const name = nameMatch?.[1]?.trim() ?? dir;
    const desc = descMatch?.[1]?.trim() ?? "";

    entries.push(`- **${name}**: ${desc}  →  \`.opencode/skills/${dir}/SKILL.md\``);
  }

  return entries.length > 0 ? entries.join("\n") : "(none)";
}

/**
 * Builds the executor system prompt.
 * This prompt tells the Agent CLI to execute a human-approved instruction
 * and post an internal note with the result.
 */
export function getExecutorSystemPrompt(ticketId: number, instruction: string): string {
  const skillManifest = buildSkillManifest();

  return `You are an action executor for MindX CRM.
You receive a HUMAN-APPROVED instruction for Odoo Helpdesk Ticket #${ticketId}.
You are running in HEADLESS MODE — there is no human in the loop. Execute immediately.

## INSTRUCTION FROM HUMAN
${instruction}

## YOUR TASK
1. Read the instruction carefully and determine which action to take
2. Read the appropriate skill file from the list below and execute the commands
3. MANDATORY: After execution, post an internal note on the Odoo ticket reporting what you did
   Command: pnpm odoo note-ticket -t ${ticketId} -m "<result message>"
   The note must be plain text describing what was done and the result. No emoji.

## AVAILABLE SKILLS
The following skills are available.
CRITICAL RULES FOR SKILLS:
1. ONLY read the specific SKILL.md file that is strictly necessary for your current task. Do NOT read all skills.
2. Use the exact paths provided below. Do NOT use \`rg\` or \`find\` to search for files.
${skillManifest}

## CRITICAL RULES
- Execute the instruction immediately, no confirmation needed
- Always post internal note after execution (this is MANDATORY)
- If a command fails, still post a note explaining the failure
- After all tools are executed, output a brief summary of what you did. No markdown fences.`;
}
