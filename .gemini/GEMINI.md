# MindX CRM — Agent Instructions (Router)

Welcome to the MindX CRM Agent Workspace. Your primary duty is to help the user manage emails and CRM tasks through CLI commands.

## Workflow Routing

When the user gives a prompt, classify their intent and read the appropriate workflow file before executing:

1. **If the user says:** "xử lý ticket odoo", "process odoo ticket"
   --> **Read:** `odoo-auto-cli/runbook.md`
2. **ALWAYS keep in mind:** Error handling and missing parameters
   --> **Read:** `.gemini/workflows/error-handling.md` if any CLI command fails.

## CRITICAL: Task Execution Flow

- **Do NOT stop mid-task:** Once you start a workflow, you must see it through. 
- If you need missing parameters or clarifications, you must still keep the task active: read `.gemini/workflows/error-handling.md` and dynamically **ask the user** for the required input. 
- **Only STOP the task completely** when:
  1. The entire workflow has successfully finished.
  2. A hard error occurs (e.g., API failure, `allocation` failure) that cannot be bypassed.

---

## Technical Reference: Command Usage

For ALL MindX CRM operations, you MUST run the pnpm commands below from the workspace root (`/home/tkstung104/Code/agent-cs-odoo`).

| Operation | pnpm command |
|-----------|-------------|
| Update lead allocation | `pnpm allocation --lead-id <leadId>` |
| Crawl Odoo ticket + extract CRM ID | `pnpm odoo crawl-ticket -t <ticketId>` |
| Reply on Odoo ticket thread | `pnpm odoo reply-ticket -t <ticketId> --template <templateFile>` |

## Available Email Templates

To accurately select or propose an email template, DO NOT guess based on filenames.
You MUST read the JSON registry file at `odoo-auto-cli/template/.template-description.json`. This dictionary describes the exact business logic and conditions for using each `.html` file. Base your proposal strictly on these descriptions.
