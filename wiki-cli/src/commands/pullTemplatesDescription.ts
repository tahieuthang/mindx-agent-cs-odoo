import fs from "fs";
import path from "path";
import { Command } from "commander";
import { getWikiPageRaw } from "../helpers.js";

export function register(program: Command) {
  program
    .command("pull-templates-description")
    .description("Pull templates description from Azure Wiki section 5.5 to local .template-description.json")
    .option("--dry-run", "Print the parsed JSON without writing to file", false)
    .action(async (options) => {
      const dryRun = options.dryRun;

      try {
        console.log("Fetching section 5.5 from Azure Wiki...");
        const pageRaw = await getWikiPageRaw("5.5");
        if (!pageRaw) {
          console.error("Failed to fetch section 5.5 from Wiki.");
          process.exit(1);
        }

        const lines = pageRaw.markdown.split("\n");
        let inTable = false;
        const descriptions: Record<string, string> = {};

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith("| Template Filename | Usage Description")) {
            inTable = true;
            continue;
          }

          if (inTable) {
            // Stop parsing if we hit a line that doesn't start with |
            if (!line.startsWith("|")) {
              inTable = false;
              continue;
            }

            // Skip separator line
            if (line.includes("| :---")) {
              continue;
            }

            // Parse row: | **filename** | description |
            const parts = line.split("|").map((p: string) => p.trim());
            if (parts.length >= 3) {
              // parts[0] is empty before first |
              // parts[1] is filename
              // parts[2] is description
              let filename = parts[1];
              // Remove markdown bold tags if present
              filename = filename.replace(/\*\*/g, "");
              const description = parts[2];
              
              if (filename && description) {
                descriptions[filename] = description;
              }
            }
          }
        }

        const keysCount = Object.keys(descriptions).length;
        console.log(`Parsed ${keysCount} rows from Wiki table.`);

        const outputJson = JSON.stringify(descriptions, null, 2);

        if (dryRun) {
          console.log("\n[DRY RUN] Parsed JSON:\n");
          console.log(outputJson);
          console.log("\n[DRY RUN] End of JSON\n");
          return;
        }

        const jsonPath = path.resolve(process.cwd(), "template", ".template-description.json");
        fs.writeFileSync(jsonPath, outputJson, "utf-8");
        
        console.log(`Successfully pulled and updated local file at ${jsonPath}`);

      } catch (error: any) {
        console.error("Error during pull:", error.message);
      }
    });
}
