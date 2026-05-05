#!/usr/bin/env node
import { Command } from "commander";
import { register as registerQuery } from "./commands/query.js";
import { register as registerSyncTemplates } from "./commands/syncTemplatesDescription.js";
import { register as registerPullTemplates } from "./commands/pullTemplatesDescription.js";

const program = new Command();
program
  .name("wiki-cli")
  .version("1.0.0")
  .description("MindX Wiki Hub - Simplified CLI for querying Azure Wiki");

// Register subcommands
registerQuery(program);
registerSyncTemplates(program);
registerPullTemplates(program);

program.parseAsync(process.argv);
