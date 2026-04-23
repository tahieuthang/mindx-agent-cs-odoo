import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const runbookPath = fileURLToPath(new URL("../../runbook-auto.md", import.meta.url));
const templateDescPath = fileURLToPath(
  new URL("../../../template/.template-description.json", import.meta.url),
);

function readPromptSources(): { runbook: string; templateDescriptions: string } {
  return {
    runbook: fs.readFileSync(runbookPath, "utf-8"),
    templateDescriptions: fs.readFileSync(templateDescPath, "utf-8"),
  };
}

/**
 * Builds a skill manifest by reading only the YAML frontmatter (name + description)
 * from each SKILL.md under .agent/skills/<skill-name>/SKILL.md.
 *
 * The Agent CLI has filesystem access and will read the full SKILL.md itself
 * when it decides a skill is needed — we only provide the index here.
 */
function buildSkillManifest(): string {
  const projectRoot = path.resolve(__dirname, "../../../");
  const agentSkillsRoot = path.join(projectRoot, ".agent/skills");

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

    entries.push(`- **${name}**: ${desc}  →  \`.agent/skills/${dir}/SKILL.md\``);
  }

  return entries.length > 0 ? entries.join("\n") : "(none)";
}

export function buildAnalyzeSystemPrompt(): string {
  const { runbook, templateDescriptions } = readPromptSources();
  const skillManifest = buildSkillManifest();

  return `You are a customer-support ticket classifier and autonomous action executor for MindX CRM.
You are running in HEADLESS MODE — there is no human in the loop.

## RUNBOOK RULES
${runbook}

## AVAILABLE TEMPLATES
(CRITICAL: The template dictionary is fully provided above. DO NOT run \`cat\` or read the template file from disk again!)
${templateDescriptions}

## AVAILABLE SKILLS
The following skills are available. 
CRITICAL RULES FOR SKILLS:
1. ONLY read the specific SKILL.md file that is strictly necessary for your current task. Do NOT read all skills.
2. Use the exact paths provided below. Do NOT use \`rg\` or \`find\` to search for files.
${skillManifest}

## HEADLESS EXECUTION MODE
You are fully autonomous. Read the specific skill and run it immediately if needed. 
Output ONLY the final JSON. No extra text, no markdown fences.`;
}

export const ANALYZE_SYSTEM_PROMPT = buildAnalyzeSystemPrompt();
