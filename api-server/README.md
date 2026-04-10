# API Server Workflow

This document describes the detailed workflow and behavior of the `api-server` package.

## Overview

`api-server` is an Express service that:

1. receives Odoo webhook events,
2. starts a LangGraph ticket workflow,
3. pauses at human review,
4. resumes after approve/reject,
5. executes side effects (email, stage update),
6. persists state in MongoDB checkpoints.

Main entry point: `api-server/src/index.ts`.

## Runtime Architecture

Core components:

- `src/index.ts`: server bootstrap, route registration, health endpoint.
- `src/graph.ts`: LangGraph node graph and transition rules.
- `src/checkpointer.ts`: MongoDB checkpointer setup and lifecycle.
- `src/queue.ts`: in-memory queue (`p-queue`) for async ticket processing.
- `src/routes/*`: webhook, approve, and Slack interactivity handlers.
- `src/nodes/*`: workflow nodes (crawl, analyze, allocation, review, execute, stage change, Slack notify).
- `src/agent/*`: AI model and prompt source.

## Endpoints

Mounted under `/api/webhook`:

- `POST /api/webhook/odoo`
- `POST /api/webhook/approve`
- `POST /api/webhook/slack-interactivity`

Health endpoint:

- `GET /health`

## LangGraph Flow

Defined in `src/graph.ts`:

`START -> crawl -> analyze -> auto_allocation -> notify_slack -> review -> execute -> change_stage -> END`

Conditional branch after `analyze`:

- if `confidence < 70` OR `templateName` is empty -> `END`
- otherwise -> continue to `auto_allocation`

## Detailed Request Flow

### 1) Odoo Webhook (`POST /api/webhook/odoo`)

File: `src/routes/webhook.ts`

Steps:

1. Parse ticket id from payload.
2. Return HTTP 400 for invalid payload.
3. Enqueue a background task via `ticketQueue`.
4. In worker:
   - connect to Odoo,
   - verify ticket exists,
   - call `graph.invoke(initialState, { configurable: { thread_id }, durability: "exit" })`.
5. Graph runs until `review` node interrupts (pause), and checkpoint is stored.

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
2. Check current graph state by `thread_id`.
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

### `crawlNode`

File: `src/nodes/crawl.ts`

- Reads ticket content from Odoo.
- Strips HTML.
- Extracts CRM lead id.
- Returns normalized ticket data.

### `analyzeNode`

File: `src/nodes/analyze.ts`

- Uses `analyzeModel` and `ANALYZE_SYSTEM_PROMPT`.
- Produces:
  - `needsAllocation`
  - `templateName`
  - `confidence`
  - `agentSummary`
  - `payload.leadId` (when valid)
- Applies safety rules:
  - low confidence => skip allocation/template.
  - missing CRM id => disable allocation.

### `autoAllocationNode`

File: `src/nodes/autoAllocation.ts`

- Runs only when `needsAllocation = true` and `payload.leadId` exists.
- Calls allocation library to reset then update payments.
- Appends result status into state.

### `notifySlackNode`

File: `src/nodes/notifySlack.ts`

- Sends approval message + buttons to Slack when Slack env vars exist.
- Non-blocking behavior on Slack errors (logs and returns).

### `reviewNode`

File: `src/nodes/review.ts`

- If no template: auto-approve.
- Otherwise pauses via `interrupt(...)` and waits for resume value.

### `executeNode`

File: `src/nodes/execute.ts`

- If approved, sends template email to ticket thread in Odoo.
- If rejected, records rejection in result.

### `changeStageNode`

File: `src/nodes/changeStage.ts`

- Finds `Solved` stage id.
- Updates ticket stage when applicable.
- Appends status to result.

## Checkpoint and Resume Model

Checkpoint backend: MongoDB (`@langchain/langgraph-checkpoint-mongodb`).

Sequence:

1. graph run starts with `thread_id`.
2. checkpointer reads prior state (`getTuple` behavior).
3. graph executes nodes and writes intermediate data.
4. graph pauses at interrupt (`review`) and checkpoint is committed.
5. approve/reject request resumes same `thread_id`.
6. graph continues from pause and commits final state.

## Environment Variables

The server uses root `.env` values:

- `OPENAI_API_KEY`
- `MONGODB_URI`
- `URL`, `DB`, `USER_NAME`, `API_KEY` (Odoo)
- `CRM_TOKEN`
- `SLACK_BOT_TOKEN`, `SLACK_CHANNEL_ID` (optional)
- `PORT`

## Local Run

From workspace root:

```bash
pnpm api
```

Or from package:

```bash
pnpm --filter api-server dev
```

## Build

```bash
pnpm --filter api-server build
```

## Testing

Current tests are in workspace root under `tests/api-server`.

Run all tests from workspace root:

```bash
pnpm test
```

Run CI mode:

```bash
pnpm test:ci
```
