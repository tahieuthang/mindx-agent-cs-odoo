import fs from "fs/promises";
import path from "path";
import process from "process";
import type { TicketStateType } from "../state.js";

type Stage = "pending" | "classified" | "completed" | "failed";

class Logger {
  private static instance: Logger;
  private logDir = path.join(process.cwd(), "logs");
  private appLogPath = path.join(this.logDir, "app.log");
  private isInitialized = false;

  private constructor() {
    this.initDirs().catch(console.error);
  }

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  private async initDirs() {
    if (this.isInitialized) return;
    const dirs = ["pending", "classified", "completed", "failed"];
    for (const d of dirs) {
      await fs.mkdir(path.join(this.logDir, d), { recursive: true }).catch(() => {});
    }
    this.isInitialized = true;
  }

  /**
   * Viết Master Log 1 lần duy nhất sau khi phân tích xong (Analyze Node)
   */
  async info(ticketId: number | string, state: Partial<TicketStateType>) {
    await this.initDirs(); // Đảm bảo folder đã tồn tại
    const time = new Date().toISOString().replace("T", " ").substring(0, 19);
    
    // Rút gọn thông báo log
    let summary = "";
    if (state.confidence && state.confidence >= 70) {
      const template = state.templateName ? state.templateName : "N/A";
      summary = `Classified successfully (Confidence: ${state.confidence}%). Action: Template [${template}].`;
    } else {
      summary = `Analysis failed or low confidence (${state.confidence}%). Moved to Pending.`;
    }

    const logLine = `[${time}] [INFO] [Ticket #${ticketId}] ${summary}\n`;
    await fs.appendFile(this.appLogPath, logLine).catch((err) => {
      console.error(`[Logger] Failed to write master log:`, err);
    });
  }

  /**
   * Di chuyển file ticket JSON qua lại giữa các folder trạng thái
   */
  async logState(ticketId: number, stage: Stage, state: Partial<TicketStateType>) {
    await this.initDirs();
    const filename = `ticket-${ticketId}.json`;
    const targetPath = path.join(this.logDir, stage, filename);

    // Xóa file thừa ở các thư mục khác (Đảm bảo chỉ tồn tại 1 nơi)
    const otherStages: Stage[] = ["pending", "classified", "completed", "failed"];
    for (const s of otherStages) {
      if (s === stage) continue;
      const oldPath = path.join(this.logDir, s, filename);
      await fs.unlink(oldPath).catch(() => {}); // catch ignore nếu file không tồn tại
    }

    // Ghi file mới
    await fs.writeFile(targetPath, JSON.stringify(state, null, 2)).catch((err) => {
      console.error(`[Logger] Failed to write state file ${targetPath}:`, err);
    });
  }
}

export const logger = Logger.getInstance();
