import { Command } from "commander";
import { readCrmToken } from "../lib/allocation.js";
import { runAllocationForLead } from "../lib/runAllocationForLead.js";
import { parseCrmVersion, withAllocationOptions } from "./common.js";

export function register(program: Command) {
  withAllocationOptions(
    program
      .command("lead")
      .description("Allocate payments for a lead by CRM lead ID")
      .requiredOption("--lead-id <leadId>", "Lead ID to process")
  ).action(
    async (opts: { leadId: string; dryRun: boolean; crmToken?: string; crmVersion: string }) => {
      try {
        const crmToken = opts.crmToken || readCrmToken();
        const crmVersion = parseCrmVersion(opts.crmVersion);
        await runAllocationForLead({
          leadId: opts.leadId,
          dryRun: opts.dryRun,
          crmToken,
          crmVersion,
        });
      } catch (error: unknown) {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
      }
    }
  );
}
