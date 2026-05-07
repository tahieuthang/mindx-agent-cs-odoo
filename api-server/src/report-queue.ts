import { Queue, Worker } from "bullmq";
import { connection } from "./queue.js";
import { spawn } from "child_process";
import path from "path";

export const reportQueue = new Queue("report_tasks", { connection });

export function startReportWorker() {
  console.log(`>>> Starting Report Worker`);
  const worker = new Worker("report_tasks", async (job) => {
    console.log(`\n Report worker: processing job ${job.name} (Job ID: ${job.id})`);

    if (job.name === "generate-weekly-report") {
      return new Promise<void>((resolve, reject) => {
        const rootDir = process.cwd();
        const pythonExecutable = path.join(rootDir, "python_analyzed_reports", ".venv", "bin", "python");
        const scriptPath = path.join(rootDir, "python_analyzed_reports", "generate_report.py");

        console.log(`>>> Executing: ${pythonExecutable} ${scriptPath}`);

        const pythonProcess = spawn(pythonExecutable, [scriptPath], {
          cwd: rootDir,
          stdio: 'pipe'
        });

        pythonProcess.stdout.on('data', (data) => {
          console.log(`[Python Report] ${data.toString().trim()}`);
        });

        pythonProcess.stderr.on('data', (data) => {
          console.error(`[Python Report Error] ${data.toString().trim()}`);
        });

        pythonProcess.on('close', (code) => {
          if (code === 0) {
            console.log(`>>> Report generated successfully (Job ID: ${job.id})`);
            resolve();
          } else {
            console.error(`>>> Report generation failed with code ${code} (Job ID: ${job.id})`);
            reject(new Error(`Python script exited with code ${code}`));
          }
        });

        pythonProcess.on('error', (err) => {
          console.error(`>>> Failed to start report generation: ${err.message}`);
          reject(err);
        });
      });
    }
  }, { connection });

  worker.on("completed", (job) => {
    console.log(`>>> Report Job completed: ${job.id}`);
  });

  worker.on("failed", (job, err) => {
    console.error(`>>> Report Job failed: ${job?.id} with error ${err.message}`);
  });

  return worker;
}

export async function scheduleWeeklyReport() {
  await reportQueue.add(
    "generate-weekly-report",
    {},
    {
      repeat: {
        pattern: "0 11 * * 5", // Every Friday at 11:00 AM
      },
    }
  );
  console.log(">>> Scheduled weekly report job (Cron: 0 11 * * 5)");
}
