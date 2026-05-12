#!/usr/bin/env node
import { Command } from "commander";
import { register as registerLead } from "./commands/lead.js";
import { register as registerPhone } from "./commands/phone.js";

const program = new Command();
program
  .name("allocation")
  .version("1.0.0")
  .description("MindX CRM payment allocation — reset and re-apply allocations per lead");

registerLead(program);
registerPhone(program);

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
