---
name: error-handling
description: global error handling skills. Automatically activate when a CLI command fails.
---
# Workflow: Global Error & Exception Handling

These rules apply to ALL actions and workflows.

## 1. System Errors

- If a tool or CLI command returns an error, **immediately report the error to the user**.
- Do NOT attempt workarounds.
- Do NOT make assumptions to bypass errors. Always ask the user before retrying with different parameters.

## 2. Allocation Failures

- **When `pnpm allocation` is called as part of a multi-step flow** (e.g. allocation → send reply):
  - If the output does NOT contain `updateAllocation success`, **STOP immediately**.
  - Do NOT proceed to the next step (e.g., do not send the email).
  - Report the CRM failure to the user and wait for further instructions.

## 3. Missing Parameters

Before executing destructive or state-changing operations, ensure you have the required parameters from the user. If they are not specified, ask first:

- Before `pnpm allocation`, ask for subcommand and args if omitted: `lead --lead-id <id>` or `phone --phone <n>` (and `--dry-run` if they want a dry run).
- Before starting a reply flow, ask for `templateFile`.
