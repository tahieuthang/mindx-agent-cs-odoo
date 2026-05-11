# API Server Workflow

This document describes the detailed workflow and behavior of the `api-server` package.

## Overview

`api-server` is an Express service and background worker that:

1. polls Odoo for visible New-stage tickets via XML-RPC (`watcher.ts`),
2. queues ticket jobs in Redis (`queue.ts`),
3. runs preflight to verify bot assignee — skips if not assigned to bot,
4. starts a LangGraph ticket workflow for each job,
5. pauses at human review,
6. resumes after approve/reject via Webhook or Slack,
7. executes side effects (email, stage update),
8. persists state in MongoDB checkpoints.

Main entry point: `api-server/src/index.ts`.

## Runtime Architecture

Core components:

- `src/index.ts`: Server bootstrap, route registration, worker initialization.
- `src/watcher.ts`: Periodically polls Odoo for visible New-stage tickets and enqueues them.
- `src/graph.ts`: LangGraph node graph and transition rules.
- `src/checkpointer.ts`: MongoDB checkpointer setup and lifecycle for LangGraph.
- `src/queue.ts`: Redis-backed queue logic for handling async ticket processing.
- `src/routes/*`: Webhook, approve, and Slack interactivity handlers.
- `src/nodes/*`: Workflow nodes (preflight, crawl, analyze, allocation, review, execute, change_stage, notify_slack).
- `src/agent/agent-cli.ts`: Spawns a local headless AI agent for classification.

## Endpoints

Mounted under `/api/webhook`:

- `POST /api/webhook/odoo` (Legacy/Fallback entry point)
- `POST /api/webhook/approve`
- `POST /api/webhook/slack-interactivity`

Health endpoint:

- `GET /health`
- `GET /ready`

## LangGraph Flow

Defined in `src/graph.ts`:

`START -> preflight -> crawl -> analyze -> notify_slack -> human_check -> (send_mail -> mark_solved) | (mark_new) -> END`
*(Note: `auto_allocation` may run internally or concurrently depending on graph configuration)*

Conditional edges:

- **After `preflight`**: if `preflightSkipped` is true -> `END` (ticket not assigned to bot).
- **After `analyze`**: if `confidence < 70` OR `templateName` is empty -> `END`.
- otherwise -> continue execution.

## Detailed Request Flow

### 1) Ticket Polling & Enqueue (`src/watcher.ts`)

Configurable via env: `WATCHER_POLLING_INTERVAL_MS` (default `300000`, minimum `1000`), `WATCHER_FETCH_LIMIT` (default `10`, minimum `1`).

Steps:

1. Periodically fetch tickets in `New` stage that are visible to the current Odoo account.
2. For each ticket, add a job to the Redis queue (`ticketQueue`).
3. The queue worker pulls the job:
   - connects to Odoo,
   - runs `preflightNode` to verify the ticket is assigned to the bot account (skips if not bot-assignee),
   - calls `graph.invoke(initialState, { configurable: { thread_id }, durability: "exit" })`.
4. Graph runs until the `review` node interrupts (pause), and checkpoint is stored in MongoDB.

### 2) Manual Approve/Reject (`POST /api/webhook/approve`)

File: `src/routes/approve.ts`

Payload:

```json
{
  "ticket_id": 123,
  "approve": true
}
```

Steps:

1. Validate payload.
2. Check current graph state by `thread_id` from MongoDB.
3. If ticket is not paused, return 400.
4. Resume graph with:
   `graph.invoke(new Command({ resume: { isApproved: approve } }), ...)`
5. Return result.

### 3) Slack Approval (`POST /api/webhook/slack-interactivity`)

File: `src/routes/slack.ts`

Steps:

1. Parse Slack action payload.
2. Extract action format: `approve_<ticketId>` or `reject_<ticketId>`.
3. Validate the target ticket is paused.
4. Respond immediately to Slack (replace buttons/text).
5. Resume graph asynchronously with `Command({ resume: { isApproved } })`.

## Node Responsibilities

### `preflightNode`

File: `src/nodes/preflight.ts`

- Checks the ticket's `user_id` (assignee) against the bot account config via `isBotAssignee`.
- If the ticket is **not** assigned to the bot → sets `preflightSkipped: true` and skips processing.
- Also verifies the ticket is in `New` stage and filters out chatter-post messages from automation accounts.

### `crawlNode`

File: `src/nodes/crawl.ts`

- Reads ticket content from Odoo via RPC.
- Strips HTML.
- Extracts CRM lead ids.
- Returns normalized ticket data.

### `analyzeNode`

File: `src/nodes/analyze.ts`

- Spawns the **Headless Agent CLI** (`agent -f -p "..."`) locally to classify the ticket.
- Produces:
  - `needsAllocation`
  - `templateName`
  - `confidence`
  - `agentSummary`
  - `payload.leadIds` (when valid)
  - `trendTags`
- Logs trend tags if confidence is high.
- Applies safety rules (e.g. low confidence => skip).

### `notifySlackNode`

File: `src/nodes/notifySlack.ts`

- Sends approval message + buttons to Slack when Slack env vars exist.
- Non-blocking behavior on Slack errors (logs and returns).

### `humanCheckNode`

File: `src/nodes/humanCheck.ts`

- If no template: auto-approve.
- Otherwise pauses via `interrupt(...)` and waits for resume value.

### `sendMailNode`

File: `src/nodes/sendMail.ts`

- If approved, fetches the template from Azure Wiki via `odoo-auto-cli`.
- Sends template email to the ticket thread in Odoo.

### `markNewNode`

File: `src/nodes/markNew.ts`

- If rejected, sets the ticket stage back to `New`.

### `markSolvedNode`

File: `src/nodes/markSolved.ts`

- Finds `Solved` stage id.
- Updates ticket stage when applicable.
- Appends status to result.

## Checkpoint and Resume Model

- **Queue**: Redis via BullMQ (`ioredis`).
- **Graph Checkpoint Backend**: MongoDB (`@langchain/langgraph-checkpoint-mongodb`).

Sequence:

1. graph run starts with `thread_id`.
2. checkpointer reads prior state (`getTuple`).
3. graph executes nodes and writes intermediate data.
4. graph pauses at interrupt (`review`) and checkpoint is committed to Mongo.
5. approve/reject request resumes same `thread_id`.
6. graph continues from pause and commits final state.

## Environment Variables

The server uses root `.env` values:

- `OPENAI_API_KEY`
- `MONGODB_URI`
- `REDIS_URL`
- `URL`, `DB`, `USER_NAME`, `API_KEY` (Odoo)
- `CRM_TOKEN`
- `SLACK_BOT_TOKEN`, `SLACK_CHANNEL_ID` (optional)
- `PORT`
- `AGENT_NAME` (Defaults to `agent`)
- `QUEUE_CONCURRENCY` (Defaults to `1`)
- `PREFLIGHT_STAGE_KEYWORD` (Defaults to `new`)
- `PREFLIGHT_BOT_AUTHOR_KEYWORDS` (Comma-separated author keywords treated as automation accounts)
- `WATCHER_POLLING_INTERVAL_MS`, `WATCHER_FETCH_LIMIT` (Watcher polling; see watcher section above)
- `ODOO_BOT_USER_ID` (Exact Odoo user ID for the bot account — if set, skips keyword matching)
- `ODOO_BOT_ASSIGNEE_KEYWORDS` (Comma-separated assignee name keywords to identify bot account; defaults to `odoobot, odoo bot, bot, hà thanh tùng`)

## Local Run

From workspace root:

```bash
pnpm api-dev
```

## Build

```bash
pnpm --filter api-server build
```

## Testing

Run all tests from workspace root:

```bash
pnpm test
```
