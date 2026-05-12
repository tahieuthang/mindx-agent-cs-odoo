# MindX CRM Hybrid Agent

Monorepo for Odoo Helpdesk automation using LangGraph, Headless Agent CLI, Express, and local tools.

## Project Structure

```text
.
├── api-server/         # Express server, Redis queue, and LangGraph orchestration
├── odoo-auto-cli/      # Odoo XML-RPC helpers and template loader
├── allocation-cli/     # CRM payment allocation CLI
├── wiki-cli/           # Azure DevOps Wiki search tool
├── tests/              # Jest test suites
├── .env.example
├── pnpm-workspace.yaml
└── package.json
```

For detailed workflow and API behavior, see `api-server/README.md`.

## Requirements

- Node.js 20+
- pnpm 10+
- MongoDB (for LangGraph checkpointer)
- Redis (for ticket polling & queueing)
- Agent CLI (`agent` tool installed locally for headless ticket classification)
- Odoo credentials
- CRM token

## Environment Variables

Create `.env` at workspace root:

```bash
cp .env.example .env
```

Required variables:

```env
# CRM
CRM_TOKEN="Bearer <your-crm-token>"

# Odoo
URL="https://<your-domain>.odoo.com"
DB="<your-database>"
USER_NAME="<your-email>"
API_KEY="<your-odoo-api-key>"

# AI + Storage
OPENAI_API_KEY="sk-..."
MONGODB_URI="mongodb+srv://..."
REDIS_URL="redis://localhost:6379"

# Agent Config
AGENT_NAME="agent" || "codex"

# Azure Wiki (Optional)
AZURE_ORG="techkids"
AZURE_PROJECT="mindx-cs-wiki"
AZURE_PAT="your-azure-personal-access-token"

# Slack (optional)
SLACK_BOT_TOKEN="xoxb-..."
SLACK_CHANNEL_ID="C0..."

# API Server
PORT=3000
```

## Quick Start

### 1. Install Global Prerequisites

**Install pnpm:**
```bash
npm install -g pnpm
```

**Install Codex CLI:** (starts with `codex` command)
```bash
npm i -g @openai/codex@latest
```

**Install Cursor CLI:** (starts with `agent` command)
```bash
curl https://cursor.com/install -fsS | bash
```

**Install and Run Redis:**
You can install Redis locally via `apt`:
```bash
sudo apt update
sudo apt install redis-server
sudo systemctl start redis-server
```
*Alternatively, run via Docker:*
```bash
docker run -d --name redis-server -p 6379:6379 redis:latest
```

### 2. Install Project Dependencies

```bash
pnpm install
```

Run API server (starts watcher + queue + express):

```bash
pnpm api-dev
```

Run Allocation CLI:

```bash
pnpm allocation lead --lead-id <leadId> [--crm-version v1|v2] [--dry-run]
pnpm allocation phone --phone <phone> [--crm-version v1|v2] [--dry-run]
```

Run Wiki CLI:

```bash
pnpm wiki query "<templateName>"
```

## Build and Test

Build all packages:

```bash
pnpm build
```

Run tests:

```bash
pnpm test
```

CI test command:

```bash
pnpm test:ci
```
