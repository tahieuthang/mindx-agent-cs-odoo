import type { Command } from "commander";
import type { CrmVersion } from "../lib/allocation.js";

export function withAllocationOptions(cmd: Command): Command {
  return cmd
    .option("--crm-token <crmToken>", "CRM Bearer token (default: CRM_TOKEN env)")
    .option("--crm-version <crmVersion>", "CRM API version: v1 or v2", "v2")
    .option("--dry-run", "Print payloads without calling the API", false);
}

export function parseCrmVersion(value: string): CrmVersion {
  if (value === "v1" || value === "v2") return value;
  throw new Error(`Invalid --crm-version: ${value} (expected v1 or v2)`);
}
