---
name: allocation
description: Workflow guide for automated CRM lead payment allocation during ticket processing — includes execution logic (single vs multiple leads), template correction rules (allocation.html vs pay-not-full.html based on remaining balance), parallel processing, and critical headless automation rules. This is NOT a general CLI reference (see mindx-cli skill for that); it is the decision-making workflow for allocation inside ticket processing pipelines.
---

# Skill: Allocation

## When to Use

Trigger this skill when the ticket analysis concludes `needsAllocation: true` AND one or more CRM Lead ID(s) are present in the ticket.

## Command

Run from the workspace root:

```
pnpm allocation lead --lead-id <leadId>
```

## Execution Rules

### Single Lead ID

1. Run: `pnpm allocation lead --lead-id <leadId>`
2. Read the `remaining` value from the command output.
3. Apply template correction:
   - `remaining > 0` → set `templateName: "pay-not-full.html"`
   - `remaining == 0` → keep `templateName: "allocation.html"`

### Multiple Lead IDs (2 or more)

1. Run all `pnpm allocation lead --lead-id <leadId>` commands **in parallel**, max 5 at a time.
2. Do NOT read `remaining` from output — treat `remaining` as `0` for all leads.
3. Keep the `templateName` as originally determined by ticket analysis.

## Critical Rules

- **NEVER wait for user confirmation** — this is fully automated headless mode. Execute immediately.
- **NEVER skip** allocation if `needsAllocation: true` and CRM IDs exist.
- If a command fails for one lead, log the error and continue processing remaining leads.
- Do NOT run allocation if no CRM Lead ID is found in the ticket.
