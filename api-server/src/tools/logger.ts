import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOGS_DIR = path.resolve(__dirname, '../../logs');
const MASTER_LOG_FILE = path.join(LOGS_DIR, 'master-log.txt');

// Ensure directories exist
function ensureDirs() {
  const dirs = [
    LOGS_DIR,
    path.join(LOGS_DIR, 'pending'),
    path.join(LOGS_DIR, 'classified'),
    path.join(LOGS_DIR, 'completed'),
  ];
  for (const d of dirs) {
    if (!fs.existsSync(d)) {
      fs.mkdirSync(d, { recursive: true });
    }
  }
}

export type TicketStatus = 'pending' | 'classified' | 'completed';

export async function logTicketStatus(
  ticketId: number,
  title: string,
  status: TicketStatus,
  summary: string,
  ticketData: any
): Promise<{ success: boolean; message: string }> {
  try {
    ensureDirs();

    // 1. Write individual JSON file
    const jsonPath = path.join(LOGS_DIR, status, `ticket-${ticketId}.json`);
    const payload = {
      timestamp: new Date().toISOString(),
      ticketId,
      title,
      status,
      summary,
      rawTicketData: ticketData
    };
    fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf8');

    // 2. Append to master log
    const timeStr = new Date().toLocaleString('vi-VN');
    const logLine = `[${timeStr}] Ticket ${ticketId} - ${title} | Trạng thái: ${status.toUpperCase()} | Hành động: ${summary}\n`;
    fs.appendFileSync(MASTER_LOG_FILE, logLine, 'utf8');

    return { success: true, message: `Successfully logged ticket ${ticketId} as ${status}` };
  } catch (err: any) {
    console.error(`[Logger] Failed to log ticket ${ticketId}:`, err);
    return { success: false, message: `Failed to log ticket: ${err.message}` };
  }
}
