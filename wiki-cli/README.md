# wiki-cli

A command-line tool and library for fetching documentation and email templates directly from Azure DevOps Wiki.

## Setup

The tool requires Azure DevOps configuration. Ensure the following environment variables are set in your root `.env` or exported in your terminal:

```env
AZURE_ORG="techkids"
AZURE_PROJECT="mindx-cs-wiki"
AZURE_PAT="your-azure-personal-access-token"
AZURE_WIKI_ID="mindx-cs-wiki.wiki"
```

Install dependencies:

```bash
pnpm install
```

## Usage

### As a CLI Tool

You can query the Azure Wiki directly from the terminal to fetch markdown content. You can search by template name (`-t`) or by index (`-i`).

From the current directory:

```bash
pnpm wiki query -t "<template-name>"
pnpm wiki query -i "<index>"
```

From the workspace root directory:

```bash
pnpm wiki query -t "<template-name>"
```

Example:

```bash
pnpm wiki query -t "allocation.html"
pnpm wiki query -i "8.1"
```

### As a Library

You can import the helper functions into other packages (like `odoo-auto-cli` or `api-server`):

```typescript
import { getWikiPage } from 'wiki-cli/helpers.js';

async function fetchTemplate() {
  const data = await getWikiPage("allocation.html");
  if (data) {
    console.log(data.title);
    console.log(data.markdown);
  }
}
```

## Structure

- `src/index.ts` - Main CLI entry point.
- `src/commands/query.ts` - Commander logic for the `query` action.
- `src/helpers.ts` - Core Azure DevOps REST API fetching logic.
