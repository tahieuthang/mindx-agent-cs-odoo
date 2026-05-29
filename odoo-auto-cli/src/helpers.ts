import odoo from 'odoo-xmlrpc';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getWikiPage } from 'wiki-cli/dist/helpers.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const config = {
  url: process.env.URL || 'https://tunght104.odoo.com',
  db: process.env.DB || 'tunght104',
  username: process.env.USER_NAME || 'tunght@mindx.com.vn',
  password: process.env.API_KEY || '',
};

const REQUEST_TIMEOUT_MS = parseInt(process.env.REQUEST_TIMEOUT_MS || "30000", 10);

let connection: any = null;

export function logMockMutation(type: string, targetId: any, payload: any) {
  try {
    const logFilePath = '/home/tunglam/mindx-agent-cs-odoo/logs/mock_mutations.json';
    const logDir = path.dirname(logFilePath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    let logs: any[] = [];
    if (fs.existsSync(logFilePath)) {
      try {
        const content = fs.readFileSync(logFilePath, 'utf8');
        logs = JSON.parse(content);
        if (!Array.isArray(logs)) logs = [];
      } catch (e) {
        logs = [];
      }
    }
    logs.push({
      timestamp: new Date().toISOString(),
      type,
      targetId,
      payload
    });
    fs.writeFileSync(logFilePath, JSON.stringify(logs, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write mock mutation log:', err);
  }
}

/**
 * Connect to Odoo and return the connection instance.
 * Reuses existing connection if already established.
 */
export async function connectOdoo(): Promise<any> {
  console.log(`[DEBUG connectOdoo] USE_MOCK_DATA = '${process.env.USE_MOCK_DATA}'`);
  if (process.env.USE_MOCK_DATA === 'true') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error("CRITICAL SAFETY ERROR: USE_MOCK_DATA cannot be enabled in production environments!");
    }
    return { execute_kw: () => {} };
  }

  if (connection) return connection;

  const conn = new odoo(config);

  await new Promise<void>((resolve, reject) => {
    conn.connect((err: any) => {
      if (err) return reject(new Error(`Odoo connection failed: ${err.message || err}`));
      resolve();
    });
  });

  connection = conn;
  console.log('Đã kết nối Odoo thành công!');
  return conn;
}

/**
 * Promisified wrapper around conn.execute_kw.
 */
export async function executeKw(model: string, method: string, args: any[]): Promise<any> {
  if (process.env.USE_MOCK_DATA === 'true') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error("CRITICAL SAFETY ERROR: USE_MOCK_DATA cannot be enabled in production environments!");
    }
    console.log(`[MOCK ODOO] executeKw ${model}.${method}`);
    if (model === 'helpdesk.ticket' && method === 'search_read') {
      const flatArgs = args.flat(Infinity);
      const idIdx = flatArgs.indexOf('id');
      const ticketId = idIdx !== -1 && idIdx + 2 < flatArgs.length ? flatArgs[idIdx + 2] : null;
      // @ts-ignore
      const { getAllFakeTickets, getFakeTicketById } = await import('live-data-fetcher/dist/data.js');
      if (ticketId) {
        const ticket = getFakeTicketById(ticketId);
        if (ticket) return [{ ...ticket, stage_id: [1, 'New'], user_id: [2, 'OdooBot'] }];
        return [];
      } else {
        return getAllFakeTickets().map((t: any) => ({ ...t, stage_id: [1, 'New'], user_id: [2, 'OdooBot'] }));
      }
    }
    if (model === 'mail.message' && method === 'search_read') {
      return [{ id: 1, author_id: [2, 'OdooBot'], message_type: 'comment' }];
    }
    if (method === 'write') {
      let ticketId: any = null;
      if (args && args[0]) {
        ticketId = Array.isArray(args[0][0]) ? args[0][0][0] : args[0][0];
      }
      logMockMutation('odoo_write', ticketId, { model, args });
      return true;
    }
    if (model === 'mail.compose.message' && method === 'create') {
      logMockMutation('odoo_mail_compose_create', null, { model, args });
      return 999;
    }
    if (model === 'mail.compose.message' && method === 'action_send_mail') {
      logMockMutation('odoo_mail_compose_send', args[0]?.[0]?.[0] || args[0]?.[0], { model, args });
      return true;
    }
    if (method === 'message_post') {
      logMockMutation('odoo_message_post', null, { model, args });
      return true;
    }
    return [];
  }

  const conn = await connectOdoo();

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Odoo execute_kw timeout after ${REQUEST_TIMEOUT_MS}ms (${model}.${method})`));
    }, REQUEST_TIMEOUT_MS);

    conn.execute_kw(model, method, args, (err: any, result: any) => {
      clearTimeout(timeout);
      if (err) return reject(new Error(`Odoo execute_kw error (${model}.${method}): ${err.message || err}`));
      resolve(result);
    });
  });
}

export type OdooMany2One = [number, string] | false;

export type TicketAssignee = {
  id: number;
  name: string;
  user_id?: OdooMany2One;
};

const DEFAULT_BOT_ASSIGNEE_KEYWORDS = ['odoobot', 'odoo bot', 'bot', 'hà thanh tùng'];

export function getBotUserId(): number | null {
  const raw = process.env.ODOO_BOT_USER_ID;
  if (!raw) return null;

  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getBotAssigneeKeywords(): string[] {
  const raw = process.env.ODOO_BOT_ASSIGNEE_KEYWORDS;
  if (!raw) return DEFAULT_BOT_ASSIGNEE_KEYWORDS;

  const keywords = raw
    .split(',')
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);

  return keywords.length > 0 ? keywords : DEFAULT_BOT_ASSIGNEE_KEYWORDS;
}

export function isBotAssignee(assignee: OdooMany2One | undefined): boolean {
  if (!assignee || !Array.isArray(assignee)) return false;

  const botUserId = getBotUserId();
  if (botUserId !== null) {
    return assignee[0] === botUserId;
  }

  const assigneeName = String(assignee[1] ?? '').toLowerCase();
  return getBotAssigneeKeywords().some((keyword) => assigneeName.includes(keyword));
}

export function formatOdooMany2One(value: OdooMany2One | undefined): string {
  return value && Array.isArray(value) ? `[${value[0]}] ${value[1]}` : '(none)';
}

export async function getTicketAssignee(ticketId: number): Promise<TicketAssignee | null> {
  const tickets = await executeKw('helpdesk.ticket', 'search_read', [
    [[['id', '=', ticketId]]],
    { fields: ['id', 'name', 'user_id'], limit: 1 },
  ]) as TicketAssignee[];

  return tickets?.[0] ?? null;
}

/**
 * Fetch template content from Azure Wiki and extract the HTML block.
 */
export async function loadTemplate(templateName: string): Promise<string> {
  const data = await getWikiPage(templateName);
  if (!data) {
    throw new Error(`Template not found on Wiki: ${templateName}`);
  }

  // Extract the HTML block if it is wrapped in markdown ```html ... ```
  const match = data.markdown.match(/```html\s*([\s\S]*?)\s*```/i);
  if (match && match[1]) {
    return match[1].trim();
  }

  // Fallback to the raw markdown if no html block is found
  return data.markdown;
}

/**
 * Extract all CRM Lead IDs from a ticket description string.
 * Looks for patterns like id=%22<hex_id>%22 or id=<hex_id> in CRM URLs.
 */
export function extractCrmIds(description: string): string[] {
  if (!description) return [];

  // This regex supports id=ID, id="ID", or id=%22ID%22
  const matches = [...description.matchAll(/id=(?:%22|")?([a-f0-9]{24})(?:%22|")?/gi)];

  return Array.from(new Set(matches.map(m => m[1]).filter((id): id is string => Boolean(id))));
}

/**
 * Extract all phone numbers from a description string.
 * Formats them to +84...
 */
export function extractPhoneNumbers(description: string): string[] {
  if (!description) return [];

  const matches = description.match(/(?:\+?84|0)\d{8,13}\b/g);
  if (!matches) return [];

  const phones = matches.map(match => {
    let num = match.replace(/[\s.-]/g, '');
    if (num.startsWith('0')) {
      num = '84' + num.slice(1);
    } else if (num.startsWith('+84')) {
      num = num.slice(1);
    } else if (!num.startsWith('84')) {
      num = '84' + num;
    }
    return `+${num}`;
  });

  return Array.from(new Set(phones));
}

/**
 * Strip HTML tags from a string, returning clean plain text.
 */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n\s*\n/g, '\n')
    .trim();
}
