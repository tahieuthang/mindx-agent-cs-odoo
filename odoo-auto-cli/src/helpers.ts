import odoo from 'odoo-xmlrpc';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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

/**
 * Connect to Odoo and return the connection instance.
 * Reuses existing connection if already established.
 */
export async function connectOdoo(): Promise<any> {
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

/**
 * Load template file content from the template/ directory.
 */
export function loadTemplate(filePath: string): string {
  const base = path.resolve(__dirname, "../../template");
  const candidates = [path.join(base, filePath), path.join(base, `${filePath}.html`)];
  const templateFilePath = candidates.find((p) => fs.existsSync(p));
  if (!templateFilePath) throw new Error(`Template not found: ${filePath} or ${filePath}.html`);
  return fs.readFileSync(templateFilePath, "utf-8");
}

/**
 * Extract CRM Lead ID from a ticket description string.
 * Looks for patterns like id=%22<hex_id>%22 or id=<hex_id> in CRM URLs.
 */
export function extractCrmId(description: string): string | null {
  if (!description) return null;

  // This regex supports id=ID, id="ID", or id=%22ID%22
  const match = description.match(/id=(?:%22|")?([a-f0-9]{24})(?:%22|")?/i);

  return match?.[1] ?? null;
}

/**
 * Extract phone number from a description string.
 * Looks for phone numbers starting with +84 or 84.
 */
export function extractPhoneNumber(description: string): string | null {
  if (!description) return null;

  // This regex finds a string starting with 84 or +84, 
  const match = description.match(/(?:84)[\d\s.-]{8,13}\b/);

  if (match) {
    // Cleaning string
    const cleanNumber = match[0].replace(/[\s.-]/g, '');

    // Return result and add "+" previous
    return `+${cleanNumber}`
  }

  return null;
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
