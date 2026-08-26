import type { Env } from '../../config/env.js';
import type { WhatsAppAdapter, WhatsAppListRow } from './types.js';

export class MetaWhatsAppAdapter implements WhatsAppAdapter {
  constructor(
    private readonly env: Env,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async sendText(to: string, body: string): Promise<void> {
    await this.send({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: stripPlus(to),
      type: 'text',
      text: { preview_url: false, body },
    });
  }

  async sendFaultTypeList(to: string, rows: WhatsAppListRow[]): Promise<void> {
    await this.send({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: stripPlus(to),
      type: 'interactive',
      interactive: {
        type: 'list',
        header: { type: 'text', text: 'نوع العطل' },
        body: { text: 'اختر نوع العطل لفتح تذكرة صيانة.' },
        action: {
          button: 'الأنواع',
          sections: [
            {
              title: 'Fault types',
              rows: rows.slice(0, 10).map((row) => ({
                id: row.id.slice(0, 200),
                title: row.title.slice(0, 24),
                ...(row.description ? { description: row.description.slice(0, 72) } : {}),
              })),
            },
          ],
        },
      },
    });
  }

  private async send(payload: Record<string, unknown>): Promise<void> {
    const url = `https://graph.facebook.com/${this.env.WHATSAPP_API_VERSION}/${this.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const response = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`WhatsApp Cloud API error ${response.status}: ${text}`);
    }
  }
}

function stripPlus(phone: string): string {
  return phone.replace(/^\+/, '');
}
