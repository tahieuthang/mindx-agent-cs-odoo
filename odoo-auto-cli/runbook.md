# Odoo Auto CLI — Agent Runbook

This document describes how to use the `odoo-auto-cli` commands for processing Odoo Helpdesk tickets.

## Commands

| Operation | Command |
|-----------|---------|
| Read ticket content + extract CRM ID | `pnpm odoo crawl-ticket -t <ticketId>` |
| Reply to a ticket with HTML template | `pnpm odoo reply-ticket -t <ticketId> --template <templateFile>` |
| Reply (preview only, no API call) | `pnpm odoo reply-ticket -t <ticketId> --template <templateFile> --dry-run` |

## Flow 1: Crawl Ticket (Read + Extract CRM ID)

**When to use:** When you need to read an Odoo Helpdesk ticket's content and determine if it contains information about "not enrollment" (không enroll được), incorrect course tuition (học phí khóa học bị sai), incorrect product price (sai giá sản phẩm), or other allocation issues, and a CRM Lead ID for further processing (e.g., `pnpm allocation`).

**Steps:**
1. Run `pnpm odoo crawl-ticket -t <ticketId>`.
2. Read the output. The ticket's `Name`, `Partner`, and `Description` will be printed.
3. **Analyze the ticket description** to understand the actual issue. Determine the category:
   - **Allocation-related:** The description mentions problems like "không enroll được", "không hiển thị enroll", "không phân bổ được", "lỗi phân bổ", "allocation failed", "not enrolled", "học phí khóa học bị sai", "sai giá sản phẩm", "sai giá", or similar enrollment, pricing, or payment allocation failures.
   - **Other issues:** Any problem that does NOT involve enrollment, pricing errors, or allocation (e.g., UI bugs, login issues, data sync, etc.).
4. **Confidence check:** Rate your confidence (0–100%) in the classification above. If your confidence is **below 70%**, STOP and report: "I'm not confident enough to classify this ticket (confidence: X%). Please review and instruct me." Do NOT proceed with allocation or reply.
5. **Only if the issue is Allocation-related AND a CRM ID was found:**
   - Ask the user: "I found CRM ID: `<id>`. The issue appears to be an enrollment/pricing/allocation problem. Do you want to run `pnpm allocation --lead-id <id>`? (yes/no)". **Wait for confirmation.**
6. **If a CRM ID was found but the issue is NOT Allocation-related:**
   - Report: "CRM ID found: `<id>`, but this ticket is about `<issue summary>`, not an allocation/pricing problem. Skipping allocation."
   - Proceed to propose a reply template instead (Flow 2).
7. **If no CRM ID was found:**
   - Report: "No CRM ID found in this ticket." Do NOT run allocation.

## Flow 2: Reply to Ticket (Post HTML Template)

**When to use:** After analyzing the ticket (via Flow 1) and determining the correct response template.

**Steps:**
1. Read `odoo-auto-cli/template/.template-description.json` to select the correct template.
2. **Confidence check:** Rate your confidence (0–100%) that the chosen template matches the ticket's issue. If your confidence is **below 70%**, report: "I'm not confident which template fits this ticket (confidence: X%). Please choose a template manually." and list all available templates for the user to pick.
3. **If confidence >= 70%**, present your analysis to the user: "Based on the ticket content, I suggest using template `<templateFile>` (confidence: X%). Do you agree? (yes/no/other template name)". **Wait for user confirmation.**
4. Only after user says yes → Run `pnpm odoo reply-ticket -t <ticketId> --template <templateFile>`.
5. If output says `Đã reply ticket <id> thành công!` → the reply was posted successfully.
6. If an error occurs → report the error to the user immediately. Do NOT retry.

> ⚠️ CRITICAL: You MUST ask the user for confirmation before running ANY state-changing command (`pnpm allocation`, `pnpm odoo reply-ticket`). Never auto-execute these commands.

> ⚠️ These are **two independent flows**. Do NOT nest Flow 2 inside Flow 1. Execute them separately based on the user's instructions.

## Available Templates

Read `odoo-auto-cli/template/.template-description.json` for the complete list with descriptions.
