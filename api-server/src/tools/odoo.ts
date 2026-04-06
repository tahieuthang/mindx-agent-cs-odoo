import odoo from 'odoo-xmlrpc';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

const config = {
  url: process.env.ODOO_URL || process.env.URL || 'https://tunght104.odoo.com',
  db: process.env.ODOO_DB || process.env.DB || 'tunght104',
  username: process.env.ODOO_USER || process.env.USER_NAME || 'tunght@mindx.com.vn',
  password: process.env.ODOO_API_KEY || process.env.API_KEY || '',
};

let connection: any = null;

export async function connectOdoo(): Promise<any> {
  if (connection) return connection;
  const conn = new odoo(config);
  await new Promise<void>((resolve, reject) => {
    conn.connect((err: any) => {
      if (err) return reject(new Error(`Odoo connection failed: ${err?.message || err}`));
      resolve();
    });
  });
  connection = conn;
  return conn;
}

export async function executeKw(model: string, method: string, args: any[]): Promise<any> {
  const conn = await connectOdoo();
  return new Promise((resolve, reject) => {
    conn.execute_kw(model, method, args, (err: any, result: any) => {
      if (err) return reject(new Error(`Odoo execute_kw error (${model}.${method}): ${err?.message || err}`));
      resolve(result);
    });
  });
}

export function extractCrmId(description: string): string | null {
  if (!description) return null;

  // Regex này tìm id= theo sau bởi: 
  // 1. %22 (ngoặc kép encoded)
  // 2. " (ngoặc kép thường)
  // 3. Hoặc không có gì (dạng tham số URL bình thường)
  // Kết thúc khi gặp dấu ngoặc kép, dấu &, hoặc hết chuỗi.
  const match = description.match(/id=(?:%22|")?([a-f0-9]{24})(?:%22|"|&|$)/i);

  return match ? match[1] : null;
}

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

export async function crawlTicket(ticketId: number): Promise<{ id: number; name: string; partner: string; description: string; crmId: string | null } | null> {
  const tickets = await executeKw('helpdesk.ticket', 'search_read', [
    [[['id', '=', ticketId]]],
    { fields: ['id', 'name', 'description', 'partner_id'], limit: 1 },
  ]);

  if (!tickets || tickets.length === 0) {
    return null;
  }

  const ticket = tickets[0];
  const description = ticket.description ? stripHtml(ticket.description) : '';
  const crmId = extractCrmId(ticket.description || '');

  return {
    id: ticket.id,
    name: ticket.name,
    partner: ticket.partner_id ? ticket.partner_id[1] : '(none)',
    description,
    crmId
  };
}
