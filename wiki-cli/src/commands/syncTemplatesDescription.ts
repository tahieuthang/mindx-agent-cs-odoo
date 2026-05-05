import fs from "fs";
import path from "path";
import { Command } from "commander";
import { getWikiPageRaw, updateWikiPage } from "../helpers.js";

export function register(program: Command) {
  program
    .command("sync-templates-description")
    .description("Sync local .template-description.json to Azure Wiki section 5.5")
    .option("--dry-run", "Print the generated Markdown without pushing to Cloud", false)
    .action(async (options) => {
      const dryRun = options.dryRun;

      try {
        // 1. Read JSON
        const jsonPath = path.resolve(process.cwd(), "template", ".template-description.json");
        if (!fs.existsSync(jsonPath)) {
          console.error(`Cannot find .template-description.json at ${jsonPath}`);
          process.exit(1);
        }

        const rawJson = fs.readFileSync(jsonPath, "utf-8");
        const descriptions: Record<string, string> = JSON.parse(rawJson);

        // 2. Sort keys and build the markdown table
        const keys = Object.keys(descriptions).sort();
        let tableMd = `| Template Filename | Usage Description |\n| :--- | :--- |\n`;

        keys.forEach((key) => {
          const filename = key.endsWith(".html") ? key : `${key}.html`;
          const desc = descriptions[key];
          tableMd += `| **${filename}** | ${desc} |\n`;
        });

        console.log("Generated table rows:", keys.length);

        // 3. Fetch 5.5 page
        console.log("Fetching section 5.5 from Azure Wiki...");
        const pageRaw = await getWikiPageRaw("5.5");
        if (!pageRaw) {
          console.error("Failed to fetch section 5.5 from Wiki.");
          process.exit(1);
        }

        // 4. Inject the table
        // We find the table by looking for the start: "| Template Filename | Usage Description" and the end which is usually before "---" or EOF
        const lines = pageRaw.markdown.split("\n");
        const newLines: string[] = [];
        let inTable = false;
        let tableInjected = false;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.trim().startsWith("| Template Filename | Usage Description")) {
            inTable = true;
            if (!tableInjected) {
              newLines.push(tableMd.trim());
              tableInjected = true;
            }
            continue;
          }

          if (inTable) {
            // If the line stops being a table line (doesn't start with |)
            if (!line.trim().startsWith("|")) {
              inTable = false;
              newLines.push(line);
            }
            // Skip the rest of the old table lines
            continue;
          }

          newLines.push(line);
        }

        const finalMarkdown = newLines.join("\n");

        if (dryRun) {
          console.log("\n[DRY RUN] Generated Markdown:\n");
          console.log(finalMarkdown);
          console.log("\n[DRY RUN] End of Markdown\n");
          return;
        }

        // 5. Update Wiki
        console.log("Updating Azure Wiki...");
        const success = await updateWikiPage(pageRaw.path, finalMarkdown, pageRaw.eTag);

        if (success) {
          console.log("Successfully synchronized templates to Azure Wiki section 5.5!");
        }

      } catch (error: any) {
        console.error("Error during sync:", error.message);
      }
    });
}
