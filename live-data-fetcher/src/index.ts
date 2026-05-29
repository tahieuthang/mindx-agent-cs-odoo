#!/usr/bin/env node
import { Command } from 'commander';
import { getFakeTicketById, getAllFakeTickets } from './data.js';

import { fileURLToPath } from 'url';

const program = new Command();

program
  .name('live-data')
  .description('Mock CLI to fetch fake Odoo ticket data')
  .version('1.0.0');

program
  .command('ticket')
  .description('Fetch a fake ticket by ID')
  .requiredOption('-i, --id <number>', 'Ticket ID to fetch')
  .action((options: any) => {
    if (!/^\d+$/.test(options.id)) {
      console.error('Error: Ticket ID must be a valid positive integer.');
      process.exit(1);
    }
    const ticketId = parseInt(options.id, 10);
    
    const ticket = getFakeTicketById(ticketId);
    if (!ticket) {
      console.error(`Ticket #${ticketId} not found in mock data.`);
      process.exit(1);
    }

    console.log(JSON.stringify(ticket, null, 2));
  });

program
  .command('list')
  .description('List all fake tickets')
  .action(() => {
    const tickets = getAllFakeTickets();
    console.log(JSON.stringify(tickets, null, 2));
  });

export async function getStudentContext(leadId: string): Promise<string> {
  if (process.env.USE_MOCK_DATA === 'true') {
    const tickets = getAllFakeTickets();
    const ticket = tickets.find(t => t.crmLeadId === leadId);
    return ticket?.studentContext || `Mock context for lead ${leadId} not found.`;
  }
  return `Production context for lead ${leadId}`;
}

// Only parse arguments if run as CLI directly
let isMain = false;
if (process.argv[1]) {
  try {
    isMain = fileURLToPath(import.meta.url) === process.argv[1];
  } catch {
    // ignore
  }
}
if (isMain || process.argv[1]?.endsWith('live-data')) {
  program.parse();
}
