import type { FastifyBaseLogger } from 'fastify';
import type { MockWhatsAppMessage, WhatsAppAdapter, WhatsAppListRow } from './types.js';

export class MockWhatsAppAdapter implements WhatsAppAdapter {
  readonly sent: MockWhatsAppMessage[] = [];

  constructor(private readonly logger: FastifyBaseLogger) {}

  async sendText(to: string, body: string): Promise<void> {
    this.sent.push({ to, type: 'text', body });
    this.logger.info({ to, body }, 'mock whatsapp text');
  }

  async sendFaultTypeList(to: string, rows: WhatsAppListRow[]): Promise<void> {
    this.sent.push({ to, type: 'list', rows });
    this.logger.info({ to, rows }, 'mock whatsapp list');
  }
}
