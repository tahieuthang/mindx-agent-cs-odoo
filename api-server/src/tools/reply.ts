import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { executeKw } from './odoo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function loadTemplate(filePath: string): string {
  // `template/` is at workspace root
  const base = path.resolve(__dirname, '../../../template');
  const candidates = [path.join(base, filePath), path.join(base, `${filePath}.html`)];
  const templateFilePath = candidates.find((p) => fs.existsSync(p));
  if (!templateFilePath) throw new Error(`Template not found: ${filePath} or ${filePath}.html`);
  return fs.readFileSync(templateFilePath, 'utf-8');
}

export async function replyTicket(ticketId: number, templateName: string): Promise<{ success: boolean; message: string }> {
  try {
    const body = loadTemplate(templateName);

    const payload = {
      model: 'helpdesk.ticket',
      res_ids: [ticketId],
      body,
      composition_mode: 'comment',
      message_type: 'comment',
    };

    const wizardId = await executeKw('mail.compose.message', 'create', [[payload]]);
    await executeKw('mail.compose.message', 'action_send_mail', [[wizardId]]);

    return { success: true, message: `Successfully replied to ticket ${ticketId}` };
  } catch (error: any) {
    return { success: false, message: error.message || String(error) };
  }
}
