# MindX CRM Hybrid Agent

Monorepo for Odoo Helpdesk automation using LangGraph, Express, and CLI tools.

## Project Structure

```text
.
├── api-server/         # Webhook API + LangGraph orchestration
├── odoo-auto-cli/      # Odoo helper CLI commands
├── allocation-cli/     # CRM allocation CLI commands
├── tests/              # Jest test suites
├── .env.example
├── pnpm-workspace.yaml
└── package.json
```

For detailed workflow and API behavior, see `api-server/README.md`.

## Requirements

- Node.js 20+
- pnpm 10+
- MongoDB
- OpenAI API key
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

# AI + Checkpoint
OPENAI_API_KEY="sk-..."
MONGODB_URI="mongodb+srv://..."

# Slack (optional)
SLACK_BOT_TOKEN="xoxb-..."
SLACK_CHANNEL_ID="C0..."

# API Server
PORT=3000
```

## Quick Start

Install dependencies:

```bash
pnpm install
```

Run API server:

```bash
pnpm api
```

Run Odoo CLI:

```bash
pnpm odoo crawl-ticket -t <ticketId>
pnpm odoo reply-ticket -t <ticketId> --template <templateFile>
pnpm odoo resolve-ticket -t <ticketId>
```

Run Allocation CLI:

```bash
pnpm allocation --lead-id <leadId> [--crm-version v1|v2] [--dry-run]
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
