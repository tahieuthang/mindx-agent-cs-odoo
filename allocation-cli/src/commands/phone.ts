import { Command } from "commander";
import { readCrmToken } from "../lib/allocation.js";
import { getLeadIdsByPhone } from "../lib/getLeadId.js";
import { runAllocationForLead } from "../lib/runAllocationForLead.js";
import { parseCrmVersion, withAllocationOptions } from "./common.js";

function formatErr(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function register(program: Command) {
  withAllocationOptions(
    program
      .command("phone")
      .description(
        "Resolve one or more leads by phone (v2), then run allocation for each lead ID"
      )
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

        console.log(`Looking up lead(s) for phone: ${opts.phone}`);
        const leadIds = await getLeadIdsByPhone(opts.phone, crmToken);
        if (leadIds.length === 0) {
          console.error(`No lead found for phone: ${opts.phone}`);
          process.exit(1);
        }

        console.log(
          `Found ${leadIds.length} lead(s): ${leadIds.join(", ")}\n`
        );

        const failures: { leadId: string; message: string }[] = [];

        for (let i = 0; i < leadIds.length; i++) {
          const leadId = leadIds[i]!;
          const label = `Lead ${i + 1}/${leadIds.length} (${leadId})`;
          console.log(`${"═".repeat(60)}\n${label}\n${"═".repeat(60)}\n`);

          try {
            await runAllocationForLead({
              leadId,
              dryRun: opts.dryRun,
              crmToken,
              crmVersion,
            });
          } catch (error: unknown) {
            const message = formatErr(error);
            console.error(`[${label}] ${message}`);
            failures.push({ leadId, message });
          }
        }

        if (failures.length > 0) {
          console.error(
            `\n${failures.length} lead(s) failed of ${leadIds.length}:`
          );
          for (const f of failures) {
            console.error(`  - ${f.leadId}: ${f.message}`);
          }
          process.exit(1);
        }

        console.log(
          `\n✓ All ${leadIds.length} lead(s) for phone ${opts.phone} processed successfully.`
        );
      } catch (error: unknown) {
        console.error(formatErr(error));
        process.exit(1);
      }
    }
  );
}
