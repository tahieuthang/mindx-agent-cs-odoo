import { Router, Request, Response } from 'express';
import { processTicket } from '../agent/process-ticket.js';

const router = Router();

router.post('/api/webhook/odoo', (req: Request, res: Response) => {
  let id = req.body?.id || req.body?._id;

  if (!id && Array.isArray(req.body) && req.body.length > 0) {
    id = req.body[0].id || req.body[0]._id;
  }

  if (!id) {
    console.log(`[Webhook] Unrecognized payload:`, JSON.stringify(req.body, null, 2));
    res.status(400).json({ error: "Missing ticket id in payload" });
    return;
  }

  console.log(`[Webhook] Received ticket ID: ${id}`);

  // Respond to Odoo immediately
  res.status(200).json({ ok: true, message: "Ticket received, processing in background" });

  // Process in background
  processTicket(Number(id)).catch((err) => {
    console.error(`[Webhook] Background processing error for ticket ${id}:`, err);
  });
});

export default router;
