import { Command } from "commander";
import { getWikiPage } from "../helpers.js";

export function register(program: Command) {
  program
    .command("query")
    .description("Query the Azure Wiki for a specific page by ID or template name")
    .option("-i, --index <id>", "Fetch from Cloud by Index (e.g., 8.1)")
    .option("-t, --template-name <searchName>", "Fetch from Cloud by Template Name (e.g., drop-out)")
    .action(async (options) => {
      // Lấy query từ option nào được truyền vào
      const query = options.index || options.templateName;

      if (query) {
        const isTemplate = !!options.templateName;
        console.log(`--- Fetching from Azure Cloud by ${isTemplate ? "Template Name" : "Index"}: ${query} ---`);
        try {
          const data = await getWikiPage(query);
          if (!data) {
            console.log(`Error: ${isTemplate ? "Template" : "ID"} '${query}' not found in Cloud.`);
            return;
          }
          console.log(`[TITLE]: ${data.title.toUpperCase()}\n------------------`);
          console.log(data.markdown);
        } catch (e: any) {
          console.error("Cloud Error:", e.message);
        }
        return;
      }

      // Nếu không có option nào, hiển thị help
      program.help();
    });
}
