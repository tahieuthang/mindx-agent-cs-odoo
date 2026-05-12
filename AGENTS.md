# AGENTS.md — MindX CRM Hybrid Agent

## Quick Commands

```bash
pnpm install              # install all workspace deps
pnpm api-dev              # start dev server (tsx, watcher + queue + express)
pnpm api-prod             # run built output (node dist/index.js)
pnpm build                # tsc all packages
pnpm test                 # vitest watch mode
pnpm test:ci              # vitest run --coverage
pnpm allocation lead --lead-id <id>   # CRM payment allocation by lead ID
pnpm allocation phone --phone <n>   # resolve lead by phone (v2), then allocate
pnpm wiki query -t "<name>"      # Azure Wiki template lookup
pnpm odoo crawl-ticket -t <id>   # Odoo XML-RPC CLI
```

Dev server runs via `tsx` directly — no separate build step needed for `pnpm api-dev`.

## Architecture

pnpm workspace with 4 packages:

| Package | Purpose |
|---|---|
| `api-server` | Express + LangGraph + BullMQ (Redis queue). Main entry: `api-server/src/index.ts` |
| `odoo-auto-cli` | Odoo XML-RPC helpers (crawl, reply, resolve tickets). Used as library by api-server |
| `allocation-cli` | CRM V1/V2 payment allocation via GraphQL |
| `wiki-cli` | Azure DevOps Wiki fetcher. Used as library by api-server |

### api-server flow

Polls Odoo → queues in Redis (BullMQ) → LangGraph workflow per ticket → pauses at human_review → resumes via webhook or Slack button → sends email / updates stage.

LangGraph: `START → crawl → analyze → notify_slack → human_check → (send_mail → mark_solved) | (mark_new) → END`

After `analyze`: if confidence < 70 or templateName empty → END.

`analyzeNode` spawns a **local headless agent CLI** (`agent -f -p "..."` or `codex`) for classification. The CLI to use is controlled by `AGENT_NAME` env var (default: `agent`).

### State persistence

- **Redis**: queue (BullMQ) + polling cursor (`last_scanned_ticket_id`)
- **MongoDB**: LangGraph checkpoints (resume by `thread_id`)

Both Redis and MongoDB must be running for the server to start.

## Prerequisites

- Node.js 20+, pnpm 10+
- Redis: `docker compose up -d` (uses `docker-compose.yml` at root) or system Redis on `:6379`
- MongoDB: connection via `MONGODB_URI` env var
- `agent` CLI (Cursor) or `codex` CLI (OpenAI) installed globally — required for ticket classification

## Environment

Copy `.env.example` → `.env` at workspace root. All packages read from root `.env` via `dotenv`.

Key vars: `CRM_TOKEN`, `URL`/`DB`/`USER_NAME`/`API_KEY` (Odoo), `OPENAI_API_KEY`, `MONGODB_URI`, `REDIS_URL`, `AGENT_NAME`, `SLACK_BOT_TOKEN`/`SLACK_CHANNEL_ID` (optional), `AZURE_*` (wiki-cli).

## Testing

Tests live in `tests/` (Vitest, not Jest — README is stale). All tests target `api-server` nodes.

Vitest config aliases workspace packages (`odoo-auto-cli`, `allocation-cli`, `api-server`) and their nested `node_modules` for langchain deps.

`tests/setup-tests.ts` silences console output by default. Use `vi.restoreAllMocks` pattern in afterEach.

Run single test file: `pnpm vitest run tests/api-server/analyze-node.test.ts`

## TypeScript

Each package has its own `tsconfig.json` extending [tsconfig.base.json](tsconfig.base.json): `nodenext`, `strict`, `isolatedModules`, `types: ["node"]`, `esModuleInterop`, declarations + source maps. Per package only sets `rootDir` / `outDir` / `include`. Import paths use `.js` extension for ESM (`api-server` and libraries).

`tests/tsconfig.json` stays separate so Vitest (`vitest/globals`, path mappings) stays stable; workspace packages inherit the shared base above.

## Build

Only `api-server` needs building for production (`tsc` → `dist/`). CLIs run via `tsx` and do not need a build step.

Prod command: `pnpm api-prod` runs `node api-server/dist/index.js`.
