import fs from "fs/promises";
import path from "path";
import process from "process";
import type { TicketStateType } from "../state.js";

type Stage = "pending" | "classified" | "completed" | "failed";

class Logger {
  private static instance: Logger;
  private logDir = path.join(process.cwd(), "logs");
  private appLogPath = path.join(this.logDir, "app.log");
  private trendLogPath = path.join(this.logDir, "trend_analysis.jsonl");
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
      await fs.mkdir(path.join(this.logDir, d), { recursive: true }).catch(() => { });
    }
    this.isInitialized = true;
  }

  /**
   * Write Master Log 1 time after Analyze Node completed
   */
  async info(ticketId: number | string, state: Partial<TicketStateType>) {
    await this.initDirs(); // Ensure folder exists
    const time = new Date().toISOString().replace("T", " ").substring(0, 19);

    // Shorten log notification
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
   * Move ticket JSON file between status folders
   */
  async logState(ticketId: number, stage: Stage, state: Partial<TicketStateType>) {
    await this.initDirs();
    const filename = `ticket-${ticketId}.json`;
    const targetPath = path.join(this.logDir, stage, filename);

    // Delete redundant files in other folders (ensure only exists in one place)
    const otherStages: Stage[] = ["pending", "classified", "completed", "failed"];
    for (const s of otherStages) {
      if (s === stage) continue;
      const oldPath = path.join(this.logDir, s, filename);
      await fs.unlink(oldPath).catch(() => { }); // catch ignore if file doesn't exist
    }

    // Write new file
    await fs.writeFile(targetPath, JSON.stringify(state, null, 2)).catch((err) => {
      console.error(`[Logger] Failed to write state file ${targetPath}:`, err);
    });
  }

  /**
   * Write to a dedicated JSON Lines file for easy trend analysis
   */
  async logTrendTags(ticketId: number | string, tags: string[]) {
    await this.initDirs();
    if (!tags || tags.length === 0) return;
    
    const time = new Date().toISOString();
    const entry = JSON.stringify({ ticketId, time, tags }) + "\n";
    
    await fs.appendFile(this.trendLogPath, entry).catch((err) => {
      console.error(`[Logger] Failed to write trend analysis log:`, err);
    });
  }
}

export const logger = Logger.getInstance();
