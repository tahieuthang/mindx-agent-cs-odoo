#!/usr/bin/env node
import { Command } from 'commander';
import { getFakeTicketById, getAllFakeTickets } from './data.js';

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
    const ticketId = parseInt(options.id, 10);
    if (isNaN(ticketId)) {
      console.error('Error: Ticket ID must be a number.');
      process.exit(1);
    }
    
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

program.parse();
