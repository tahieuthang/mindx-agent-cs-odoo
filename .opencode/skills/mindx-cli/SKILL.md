---
name: mindx-cli
description: A comprehensive skill containing all CLI commands for the MindX CRM system, including Odoo Ticket processing, payment Allocation, and Wiki management. The Agent reads this skill to know exactly which commands to run. Do NOT use this skill if the prompt/context contains structured ticket analysis fields such as `needsAllocation`, `templateName`, `confidence`, `reasoning`, `summary`, or `trendTags`.
---

# MindX CLI Reference

Welcome to the MindX CLI Reference skill. This is the dictionary containing **ALL AVAILABLE COMMANDS** that the Agent can use for the CRM system. The purpose of this skill is to allow you (the Agent) to instantly understand which command to call for any given task without spending extra tokens reading other files.

## Command Usage

All commands below MUST be executed from the **workspace root directory** using `pnpm`. Do not guess or invent commands.

### 1. Payment Allocation

| Operation | CLI Command |
| :--- | :--- |
| **Update lead allocation** <br> *(Use this to reallocate payments for a specific Lead)* | `pnpm allocation lead --lead-id <leadId>` or `pnpm allocation phone --phone <phone>` |

### 2. Odoo Ticket Processing (Odoo Auto CLI)

| Operation | CLI Command |
| :--- | :--- |
| **Crawl Ticket** <br> *(Read ticket content and extract CRM ID)* | `pnpm odoo crawl-ticket -t <ticketId>` |
| **Reply Ticket** <br> *(Send a reply to the ticket thread based on an email template)* | `pnpm odoo reply-ticket -t <ticketId> --template <templateFile>` |
| **Resolve Ticket** <br> *(Change the ticket status to "Đã xử lý")* | `pnpm odoo resolve-ticket -t <ticketId>` |
| **Note Ticket** <br> *(Add an internal note to the ticket thread)* | `pnpm odoo note-ticket -t <ticketId> -m "<message>"` |

### 3. Azure Wiki Management (Wiki CLI)

| Operation | CLI Command |
| :--- | :--- |
| **Query Wiki by Name** <br> *(Fetch document content from Azure Wiki via template name)* | `pnpm wiki query -t <template-name>` <br> *(Example: `pnpm wiki query -t template-description`)* |
| **Query Wiki by Index** <br> *(Fetch document content via numerical index)* | `pnpm wiki query -i <index>` <br> *(Example: `pnpm wiki query -i 5.5`)* |
| **Pull template descriptions** <br> *(Fetch the template description table from Azure Wiki and overwrite the local `.template-description.json` file)* | `pnpm wiki pull-templates-description` |
| **Sync template descriptions** <br> *(Convert the local `.template-description.json` to Markdown and push it to Azure Wiki section 5.5)* | `pnpm wiki sync-templates-description` |
| **Dry Run for Pull/Sync** <br> *(Add the `--dry-run` flag to print the result to the console instead of writing/pushing data)* | `pnpm wiki pull-templates-description --dry-run` <br> `pnpm wiki sync-templates-description --dry-run` |

## Agent Behavioral Guidelines

1. **Quick Lookup:** Whenever you receive a request related to processing Odoo Tickets, allocating funds for a Lead, or retrieving information from the Wiki, immediately refer to the tables above to find the exact command.
2. **Selecting Email Templates:** You MUST execute `pnpm wiki query -t template-description` to read the template dictionary from the Wiki. NEVER guess based on filenames, and DO NOT attempt to read the local JSON file unless explicitly requested.
3. **No Command Invention:** Use ONLY the command syntaxes explicitly defined above. Ensure you correctly replace parameters like `<leadId>`, `<ticketId>`, `<template-name>`, etc.
4. **Error Handling:** If a command returns an error (e.g., missing parameters, network failure, CRM error), automatically refer to `../error-handling/SKILL.md` to learn how to handle the situation and report back to the user.
