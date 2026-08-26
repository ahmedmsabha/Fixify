import { afterEach, describe, expect, it, vi } from 'vitest';
import { MockWhatsAppAdapter } from '../src/adapters/whatsapp/mock.js';
import { LaravelApiError } from '../src/shared/errors.js';
import { buildApp } from '../src/app.js';
import { createMockLaravel } from './helpers/mock-laravel.js';
import { verifyMetaSignature } from '../src/adapters/whatsapp/signature.js';
import { extractMessages } from '../src/modules/whatsapp/routes.js';
import { createHmac } from 'node:crypto';

const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function incomingText(from: string, body: string) {
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        changes: [
          {
            value: {
              messages: [{ from, type: 'text', text: { body } }],
            },
          },
        ],
      },
    ],
  };
}

describe('extractMessages', () => {
  it('reads text and list replies from a Meta webhook', () => {
    const messages = extractMessages({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  { from: '9665', type: 'text', text: { body: 'عطل' } },
                  {
                    from: '9665',
                    type: 'interactive',
                    interactive: { type: 'list_reply', list_reply: { id: 'fault:3' } },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(messages).toEqual([
      { from: '9665', text: 'عطل', interactiveId: undefined },
      { from: '9665', text: undefined, interactiveId: 'fault:3' },
    ]);
  });
});

describe('verifyMetaSignature', () => {
  it('accepts a valid HMAC and rejects a bad one', () => {
    const raw = '{"ok":true}';
    const header = `sha256=${createHmac('sha256', 'secret').update(raw).digest('hex')}`;
    expect(verifyMetaSignature(raw, header, 'secret')).toBe(true);
    expect(verifyMetaSignature(raw, header, 'other')).toBe(false);
  });
});

describe('WhatsApp webhook', () => {
  it('verifies the Meta subscribe challenge', async () => {
    const app = await buildApp({
      env: { WHATSAPP_VERIFY_TOKEN: 'verify-token' },
    });
    apps.push(app);
    const response = await app.inject({
      method: 'GET',
      url: '/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-token&hub.challenge=abc123',
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('abc123');
  });

  it('rejects unregistered numbers', async () => {
    const laravel = createMockLaravel({
      findResidentByPhone: vi.fn().mockResolvedValue(null),
    });
    const app = await buildApp({ laravel });
    apps.push(app);

    const response = await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'عطل'),
    });
    expect(response.statusCode).toBe(200);
    const sent = (app.whatsapp as MockWhatsAppAdapter).sent;
    expect(sent[0]?.body).toContain('غير مسجّل');
    expect(laravel.createTicket).not.toHaveBeenCalled();
  });

  it('starts the fault flow for a registered resident', async () => {
    const laravel = createMockLaravel();
    const app = await buildApp({ laravel });
    apps.push(app);

    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'Fault'),
    });

    const sent = (app.whatsapp as MockWhatsAppAdapter).sent;
    expect(sent.some((item) => item.type === 'list')).toBe(true);
    expect(laravel.listFaultTypes).toHaveBeenCalled();
  });

  it('creates a ticket after fault type + description', async () => {
    const laravel = createMockLaravel();
    const app = await buildApp({ laravel });
    apps.push(app);

    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'عطل'),
    });
    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: {
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '966500000000',
                      type: 'interactive',
                      interactive: { list_reply: { id: 'fault:3' } },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    });
    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'المكيف لا يبرد'),
    });

    expect(laravel.createTicket).toHaveBeenCalledWith({
      resident_id: 1,
      fault_type_id: 3,
      description: 'المكيف لا يبرد',
      created_via: 'whatsapp',
    });
    const sent = (app.whatsapp as MockWhatsAppAdapter).sent;
    expect(sent.at(-1)?.body).toContain('FIX-2026-0001');
  });

  it('maps duplicate ticket errors to Arabic copy', async () => {
    const laravel = createMockLaravel({
      createTicket: vi.fn().mockRejectedValue(
        new LaravelApiError(409, 'duplicate_ticket', 'Active ticket exists'),
      ),
    });
    const app = await buildApp({ laravel });
    apps.push(app);

    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'عطل'),
    });
    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: {
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '966500000000',
                      type: 'interactive',
                      interactive: { list_reply: { id: 'fault:3' } },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    });
    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'تخطي'),
    });

    const sent = (app.whatsapp as MockWhatsAppAdapter).sent;
    expect(sent.at(-1)?.body).toContain('طلب نشط');
  });

  it('replies with Arabic status for Status inquiries', async () => {
    const laravel = createMockLaravel();
    const app = await buildApp({ laravel });
    apps.push(app);

    await app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp',
      payload: incomingText('966500000000', 'Status FIX-2026-0001'),
    });

    expect(laravel.getTicketByNumber).toHaveBeenCalledWith('FIX-2026-0001', 1);
    const sent = (app.whatsapp as MockWhatsAppAdapter).sent;
    expect(sent.at(-1)?.body).toContain('قيد التنفيذ');
  });
});
