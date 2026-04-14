import { Command } from 'commander';
import { executeKw, extractCrmId, extractPhoneNumber, stripHtml } from '../helpers.js';
import { getLeadIdByPhone } from 'allocation-cli/src/lib/getLeadId.js';

export function register(program: Command) {
  program
    .command('crawl-ticket')
    .description('Crawl Odoo Helpdesk ticket content and extract CRM ID if available')
    .requiredOption('-t, --ticket-id <ticketId>', 'Ticket ID to crawl', (v) => parseInt(v))
    .action(async (options) => {
      const ticketId: number = options.ticketId;
      try {
        const tickets = await executeKw('helpdesk.ticket', 'search_read', [
          [[['id', '=', ticketId]]],
          { fields: ['id', 'name', 'description', 'partner_id'], limit: 1 },
        ]);

        if (!tickets || tickets.length === 0) {
          console.log(`No ticket found with ID: ${ticketId}`);
          process.exit(0);
        }

        const ticket = tickets[0];
        const description = ticket.description ? stripHtml(ticket.description) : '(empty)';

        console.log('\n' + '═'.repeat(60));
        console.log(`Ticket ID: ${ticket.id}`);
        console.log(`Name: ${ticket.name}`);
        console.log(`Partner: ${ticket.partner_id ? ticket.partner_id[1] : '(none)'}`);
        console.log('═'.repeat(60));
        console.log('\nDescription:');
        console.log(description);
        console.log('═'.repeat(60));

        // Extract CRM ID
        let crmId = extractCrmId(ticket.description || '');
        if (crmId) {
          console.log(`\nCRM ID: ${crmId}`);
        } else {
          const crmPhone = extractPhoneNumber(ticket.description || '');
          if (crmPhone) {
            console.log(`\nCRM Phone: ${crmPhone}`);
            try {
              crmId = await getLeadIdByPhone(crmPhone);
              console.log(`\nCRM ID from Phone: ${crmId}`);
            } catch (err: any) {
              console.log(`\nCould not fetch CRM ID: ${err.message}`);
            }
          } else {
            console.log('\nNo CRM ID or Phone found in this ticket.');
          }
        }

      } catch (error: unknown) {
        console.error('Error:', error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}
