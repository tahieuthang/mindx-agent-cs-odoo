# Odoo Auto Agent — Runbook

This document describes the operating procedures for the autonomous AI Agent processing Odoo Helpdesk tickets via Webhook.

## Flow 1: Analyze Ticket and Allocate Payments

**When to use:** When you receive a ticket's content and a CRM Lead ID.

**Steps:**
1. **Analyze the ticket description** to understand the actual issue. Determine the category:
   - **Allocation-related:** The description mentions problems like "không enroll được", "không hiển thị enroll", "không phân bổ được", "lỗi phân bổ", "allocation failed", "not enrolled", "học phí khóa học bị sai", "sai giá sản phẩm", "sai giá", or similar enrollment, pricing, or payment allocation failures.
   - **Other issues:** Any problem that does NOT involve enrollment, pricing errors, or allocation (e.g., UI bugs, login issues, data sync, etc.).
2. **Confidence check:** Rate your confidence (0–100%) in the classification above. If your confidence is **below 70%**, STOP processing allocation. Proceed directly to choose an appropriate reply template.
3. **If the issue is Allocation-related AND a CRM ID is available:**
   - Autonomously execute the `allocate_payments` tool with the provided CRM ID. 
   - Review the result.
4. **If no CRM ID was found or it is not Allocation-related:**
   - Skip allocation and proceed to Flow 2 to reply to the ticket.

## Flow 2: Reply to Ticket

**When to use:** After analyzing the ticket and taking any necessary actions (like allocation), you MUST reply to close the loop.

**Steps:**
1. Evaluate the ticket issue and the outcome of your actions (e.g., successful allocation, failed allocation, missing CRM ID).
2. **Choose a template**: Look at the available templates down below and select the one that best matches the situation.
3. **Confidence check:** Rate your confidence (0–100%) that the chosen template matches the ticket's issue. If your confidence is **below 70%**, report: "I'm not confident which template fits this ticket (confidence: X%). And DO NOT send template. 
4. **If confidence is above 70%**: execute the `reply_ticket` tool with the selected template name and the ticket ID.
5. If an error occurs during `reply_ticket`, log the error or try a different generic template if applicable.

> ⚠️ CRITICAL: You are an autonomous agent running in the background. Do NOT ask the user for confirmation or write questions in your final messages. You must analyze, make decisions based on your confidence level, and use tools directly.

> ⚠️ CRITICAL: For audit purposes, YOU MUST always output a visible text analysis (your findings, category, and confidence score) in your message content BEFORE you invoke ANY tool calls.
