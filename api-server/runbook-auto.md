# API Server — Auto Agent Runbook

This document describes how the AI Agent classifies cases for Odoo Helpdesk tickets. For the API Server, we use an automatic approach for internal allocations, but require human approval before sending emails to customers.

## Action 1: Allocation
**When to trigger:** The description mentions "không enroll được", "không hiển thị enroll", "không phân bổ được", "lỗi phân bổ", "allocation failed", "not enrolled", "học phí khóa học bị sai", "sai giá sản phẩm", "sai giá".
**Rule:** You MUST execute the allocation command (`pnpm allocation --lead-id <CRM_ID>`) using your bash tool. After the command completes successfully, output `needsAllocation: true` in your final JSON.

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
  "summary": "1-2 sentence summary of the ticket issue and context",
  "trendTags": ["tag1", "tag2"]
}

**Rules for `trendTags`**:
1. You MUST read the available tags from `api-server/src/tags_registry.txt`.
2. Only choose 1-2 tags that represent the customer's core business problem. Prioritize using ONLY 1 tag.
3. If the customer's problem perfectly matches an existing tag, use it.
4. ESCAPE HATCH: If the ticket's issue does NOT match any existing tag, you have permission to register a new tag.
   - CRITICAL: You MUST USE YOUR BASH TOOL to execute a shell command to append your new tag to the registry file BEFORE you output the JSON.
   - Run this exact command using your bash tool: `echo -e "\nNEW_ISSUE_NAME: Brief description of the issue" >> api-server/src/tags_registry.txt`
   - Make sure your new tag is ALL_CAPS with UNDERSCORES.
   - ONLY after the bash command completes successfully, you may include `"NEW_ISSUE_NAME"` in your final JSON's `trendTags` array.
