---
name: allocation
description: Trigger this skill when the context contains a JSON analysis result (with fields: needsAllocation, templateName, confidence, reasoning, summary, trendTags) where `needsAllocation` is true AND one or more CRM Lead IDs were extracted from the Odoo support ticket.
---

# Skill: Allocation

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
