import { executeKw, formatOdooMany2One, isBotAssignee } from 'odoo-auto-cli/dist/helpers.js';
import type { TicketStateType } from "../state.js";

const DEFAULT_STAGE_KEYWORD = "new";
const DEFAULT_BOT_AUTHOR_KEYWORDS = ["odoobot", "hà thanh tùng", "public user"];

function getPreflightStageKeyword(): string {
  return (process.env.PREFLIGHT_STAGE_KEYWORD || DEFAULT_STAGE_KEYWORD).toLowerCase();
}

function getPreflightBotAuthorKeywords(): string[] {
  const value = process.env.PREFLIGHT_BOT_AUTHOR_KEYWORDS;
  if (!value) return DEFAULT_BOT_AUTHOR_KEYWORDS;

  const parsed = value
    .split(",")
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);

  return parsed.length > 0 ? parsed : DEFAULT_BOT_AUTHOR_KEYWORDS;
}

function stageNameIncludesNew(stageId: [number, string] | false | undefined): boolean {
  if (!stageId || !Array.isArray(stageId)) return false;
  return String(stageId[1]).toLowerCase().includes(getPreflightStageKeyword());
}

function isLikelyOdooBotAuthor(authorId: unknown): boolean {
  if (!authorId || !Array.isArray(authorId)) return true;
  const name = String(authorId[1] ?? "").toLowerCase();
  if (!name) return true;
  return getPreflightBotAuthorKeywords().some((keyword) => name.includes(keyword));
}

function isChatterPostType(messageType: unknown): boolean {
  return messageType === "comment" || messageType === "email";
}

export async function preflightNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  const ticketId = state.ticketId;
  console.log(`\n [Preflight ${ticketId}] Checking assignee, stage, and chatter messages…`);

  const tickets = await executeKw("helpdesk.ticket", "search_read", [
    [[["id", "=", ticketId]]],
    { fields: ["id", "stage_id", "user_id"], limit: 1 },
  ]);

  if (!tickets || tickets.length === 0) {
    throw new Error(`Ticket #${ticketId} not found in Odoo`);
  }

  const assignee = tickets[0].user_id as [number, string] | false | undefined;
  if (!isBotAssignee(assignee)) {
    const label = formatOdooMany2One(assignee);
    console.log(`   Skip: assignee is not bot (current: ${label})`);
    return {
      preflightSkipped: true,
      result: `Preflight skip: assignee is not bot (current: ${label})`,
    };
  }

  const stageId = tickets[0].stage_id as [number, string] | false | undefined;
  if (!stageNameIncludesNew(stageId)) {
    const label = stageId && Array.isArray(stageId) ? stageId[1] : "none";
    console.log(`   Skip: stage does not match keyword New (current: ${label})`);
    return {
      preflightSkipped: true,
      result: `Preflight skip: stage not New (current: ${label})`,
    };
  }

  let messages: Array<{ id: number; author_id?: unknown; message_type?: string | false }> = [];
  try {
    const domain: unknown[][] = [
      ["model", "=", "helpdesk.ticket"],
      ["res_id", "=", ticketId],
    ];
    messages = await executeKw("mail.message", "search_read", [
      [domain, ["id", "author_id", "message_type"], 0, 200, "id desc"],
    ]);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`   Preflight: could not read mail.message (${msg}), continuing to crawl`);
    return { preflightSkipped: false };
  }

  const list = (messages ?? []).filter((m) => isChatterPostType(m.message_type));
  const latest = list[0];
  if (!latest) {
    console.log(`   OK: New stage; no comment/email messages`);
    return { preflightSkipped: false };
  }

  if (!isLikelyOdooBotAuthor(latest.author_id)) {
    const authorLabel =
      Array.isArray(latest.author_id) && latest.author_id[1]
        ? String(latest.author_id[1])
        : "?";
    console.log(`   Skip: latest chatter message is not OdooBot (author: ${authorLabel})`);
    return {
      preflightSkipped: true,
      result: `Preflight skip: latest chatter message is not OdooBot (${authorLabel})`,
    };
  }

  console.log(`   OK: New stage; latest chatter message is from OdooBot`);
  return { preflightSkipped: false };
}