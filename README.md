# MindX CRM Automation Workspace

This project is a monorepo containing automation CLI tools for processing and resolving tickets in the MindX CRM and Odoo Helpdesk.

## Projects

- **[odoo-auto-cli](./odoo-auto-cli/)**: A command-line tool to crawl Odoo Helpdesk tickets, extract CRM Lead IDs, and automatically reply to tickets using pre-defined HTML templates.
- **[allocation-cli](./allocation-cli/)**: A command-line tool to automatically resolve "allocation" issues for leads (e.g., student enrollment problems, tuition fee discrepancies) by resetting and re-assigning payments via the MindX CRM API.

## Requirements

- Node.js (v20+ recommended)
- `pnpm` (Workspace package manager)

## Setup

1. **Install dependencies**:
   Run the following command at the root of the workspace to install dependencies for all sub-projects:
   ```bash
   pnpm install
   ```

2. **Environment Variables**:
   
   **For root `allocation-cli`**:
   Create a `.env` file at the root of the workspace by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Provide your CRM bearer token inside `.env`:
   ```env
   CRM-TOKEN="Bearer <Your Token>"
   ```

   **For `odoo-auto-cli`**:
   Create a `.env` file in the `odoo-auto-cli` directory:
   ```bash
   touch odoo-auto-cli/.env
   ```
   Add your Odoo API credentials:
   ```env
   URL=https://<your-domain>.odoo.com
   DB=<your-database>
   USER_NAME=<your-email>
   API_KEY=<your-api-key>
   ```

## Usage

### 1. Allocation CLI

This tool helps resolve "không enroll được" (enrollment failure) and pricing discrepancy issues by correctly re-allocating a lead's payments.

```bash
pnpm allocation --lead-id <leadId>
```

**Options:**
- `--lead-id <id>`: (Required) CRM Lead ID to process.
- `--crm-token <token>`: (Optional) Override the token in `.env`.
- `--crm-version <version>`: (Optional) Set CRM version (default: `v2`).
- `--dry-run`: (Optional) Dry run — print the payload without calling the API.

---

### 2. Odoo Auto CLI

Automates checking and replying to Odoo Helpdesk tickets. For full step-by-step agent instructions, please read the [Runbook](./odoo-auto-cli/runbook.md).

**Read ticket content & extract CRM Lead ID:**
```bash
pnpm odoo crawl-ticket -t <ticketId>
```

**Reply to a ticket with an HTML template:**
```bash
pnpm odoo reply-ticket -t <ticketId> --template <templateFile>
```
*(Templates are located in `odoo-auto-cli/template/`. See `.template-description.json` for details).*

**Options:**
- `-t, --ticketId <id>`: (Required) The Odoo Helpdesk ticket ID.
- `--template <filename>`: The name of the HTML template file (for `reply-ticket`).
- `--dry-run`: Preview the reply without posting to the API.

## Workflow Integration

These two tools are designed to work together:
1. Use `pnpm odoo crawl-ticket -t <ticketId>` to read the issue and find the missing CRM Lead ID.
2. If it's an allocation issue, run `pnpm allocation --lead-id <leadId>` to fix the payment allocation.
3. Once fixed, run `pnpm odoo reply-ticket -t <ticketId> --template <templateFile>` to inform the user that their problem has been resolved.
