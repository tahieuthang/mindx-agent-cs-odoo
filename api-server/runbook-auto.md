# Odoo Auto Agent — Runbook

This document describes the operating procedures for the autonomous AI Agent processing Odoo Helpdesk tickets via Webhook.

## Flow 1: Analyze Ticket and Allocate Payments

**When to use:** When you receive a ticket's content and a CRM Lead ID.

**Steps:**
1. **Analyze the ticket description** to understand the actual issue. Determine the category:
   - **Allocation-related:** The description mentions problems like "không enroll được", "không hiển thị enroll", "không phân bổ được", "lỗi phân bổ", "allocation failed", "not enrolled", "học phí khóa học bị sai", "sai giá sản phẩm", "sai giá", or similar enrollment, pricing, or payment allocation failures.
   - **Other issues:** Any problem that does NOT involve enrollment, pricing errors, or allocation (e.g., UI bugs, login issues, data sync, etc.).
2. **Confidence check:** Rate your confidence (0–100%) in the classification above. If your confidence is **below 70%** or the issue is completely unknown, STOP processing allocation. Proceed directly to Flow 3 and call `log_ticket_status` with status `pending`.
3. **If the issue is Allocation-related AND a CRM ID is available:**
   - Autonomously execute the `allocate_payments` tool with the provided CRM ID. 
   - Review the result. Proceed to Flow 2 to reply to the ticket, and then Flow 3.
4. **If the issue is Allocation-related but NO CRM ID was found:**
   - You CANNOT allocate and you CANNOT send an email. 
   - Proceed directly to Flow 3 and call `log_ticket_status` with status `classified` since you are missing vital information. DO NOT call `reply_ticket`.

## Flow 2: Reply to Ticket

**When to use:** ONLY when you successfully performed allocation or decided to reply to a valid issue. Do NOT use this if CRM ID is missing.

**Steps:**
1. Evaluate the ticket issue and the outcome of your actions (e.g., successful allocation).
2. **Choose a template**: Look at the available templates down below and select the one that best matches the situation.
3. **Confidence check:** Rate your confidence (0–100%) that the chosen template matches the ticket's issue. If your confidence is **below 70%**, report: "I'm not confident which template fits this ticket (confidence: X%). And DO NOT send template. 
4. **If confidence is above 70%**: execute the `reply_ticket` tool with the selected template name and the ticket ID.
5. If an error occurs during `reply_ticket`, log the error.
6. After successfully sending the reply, proceed to Flow 3.

## Flow 3: Log Status

**When to use:** ALWAYS at the end of processing a ticket, no matter what happened.

**Steps:**
1. Evaluate your final outcome.
   - If issue was unknown or unhandled: status = `pending`.
   - If issue was categorized but lacking CRM ID (so no mail sent): status = `classified`.
   - If issue was categorized, allocated (if needed), and mail was sent: status = `completed`.
2. Determine a 1-sentence summary of your actions.
3. Execute the `log_ticket_status` tool to record this into the logging system.

> ⚠️ CRITICAL: You are an autonomous agent running in the background. Do NOT ask the user for confirmation or write questions in your final messages. You must analyze, make decisions based on your confidence level, and use tools directly.

> ⚠️ CRITICAL: For audit purposes, YOU MUST always output a visible text analysis (your findings, category, and confidence score) in your message content BEFORE you invoke ANY tool calls.
