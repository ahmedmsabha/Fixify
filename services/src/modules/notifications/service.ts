import { z } from 'zod';
import type { FcmAdapter } from '../../adapters/fcm/types.js';
import type { FcmSendResult } from '../../adapters/fcm/types.js';

export const notifyPayloadSchema = z.object({
  event: z.enum(['ticket.created', 'ticket.assigned', 'ticket.completed']),
  tokens: z.array(z.string().min(1)).min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  data: z.record(z.string(), z.string()).optional(),
});

export type NotifyPayload = z.infer<typeof notifyPayloadSchema>;

export class NotificationService {
  constructor(private readonly fcm: FcmAdapter) {}

  send(payload: NotifyPayload): Promise<FcmSendResult> {
    return this.fcm.send(payload);
  }
}
