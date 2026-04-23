# API Server — Auto Agent Runbook

This document describes how the AI Agent classifies cases for Odoo Helpdesk tickets. For the API Server, we use an automatic approach for internal allocations, but require human approval before sending emails to customers.

## Action 1: Allocation
**When to trigger:** The description mentions "không enroll được", "không hiển thị enroll", "không phân bổ được", "lỗi phân bổ", "allocation failed", "not enrolled", "học phí khóa học bị sai", "sai giá sản phẩm", "sai giá".
**Rule:** Output `needsAllocation: true` (only if a CRM ID is found). This action is Auto-Run (no human confirmation).

## Action 2: Reply Email (Template)
**When to trigger:** We have an HTML template that matches the customer's problem.
**Rule:** Output the `templateName`. This action requires human approval before sending.

## Expected Behaviour
A single ticket might require BOTH allocation AND an email reply. For example, if a user cannot enroll due to remaining funds, the agent should run allocation (auto) AND send the 'allocation.html' email (interrupted for approval).

## Output Format (JSON)
{
  "needsAllocation": boolean,
  "templateName": "filename.html or empty string",
  "confidence": 0-100,
  "reasoning": "brief explanation",
  "summary": "1-2 sentence summary of the ticket issue and context"
}
