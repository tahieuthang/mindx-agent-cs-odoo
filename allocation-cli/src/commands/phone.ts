import { Command } from "commander";
import { readCrmToken } from "../lib/allocation.js";
import { getLeadIdByPhone } from "../lib/getLeadId.js";
import { runAllocationForLead } from "../lib/runAllocationForLead.js";
import { parseCrmVersion, withAllocationOptions } from "./common.js";

export function register(program: Command) {
  withAllocationOptions(
    program
      .command("phone")
      .description("Resolve lead by phone number, then allocate payments for that lead")
      .requiredOption("--phone <phoneNumber>", "Phone number used in CRM (same as Lead_getList query)")
  ).action(
    async (opts: {
      phone: string;
      dryRun: boolean;
      crmToken?: string;
      crmVersion: string;
    }) => {
      try {
        const crmToken = opts.crmToken || readCrmToken();
        const crmVersion = parseCrmVersion(opts.crmVersion);

        console.log(`Looking up lead for phone: ${opts.phone}`);
        const leadId = await getLeadIdByPhone(opts.phone, crmToken);
        if (!leadId) {
          process.exit(1);
        }
        console.log(`Resolved lead ID: ${leadId}\n`);

        await runAllocationForLead({
          leadId,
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
