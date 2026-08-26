import { afterEach, describe, expect, it } from 'vitest';
import { MockFcmAdapter } from '../src/adapters/fcm/mock.js';
import { buildApp } from '../src/app.js';
import { notifyPayloadSchema } from '../src/modules/notifications/service.js';

const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('notify payload schema', () => {
  it('accepts a valid Laravel notify event', () => {
    const parsed = notifyPayloadSchema.parse({
      event: 'ticket.completed',
      tokens: ['abc'],
      title: 'تم الإنجاز',
      body: 'Your ticket has been completed',
      data: { ticket_number: 'FIX-2026-0001', status: 'completed' },
    });
    expect(parsed.event).toBe('ticket.completed');
  });

  it('rejects empty tokens', () => {
    const result = notifyPayloadSchema.safeParse({
      event: 'ticket.created',
      tokens: [],
      title: 't',
      body: 'b',
    });
    expect(result.success).toBe(false);
  });
});

describe('POST /internal/notify', () => {
  it('rejects missing service key', async () => {
    const app = await buildApp();
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/internal/notify',
      payload: {
        event: 'ticket.assigned',
        tokens: ['token'],
        title: 'New task',
        body: 'You have been assigned a new ticket',
      },
    });
    expect(response.statusCode).toBe(401);
  });

  it('sends via the mock FCM adapter', async () => {
    const app = await buildApp();
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/internal/notify',
      headers: { 'x-service-key': 'test-service-key-16' },
      payload: {
        event: 'ticket.assigned',
        tokens: ['token-1', 'token-2'],
        title: 'New task',
        body: 'You have been assigned a new ticket',
        data: { ticket_number: 'FIX-2026-0001' },
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({ event: 'ticket.assigned', successCount: 2, failureCount: 0 });
    const fcm = app.fcm as MockFcmAdapter;
    expect(fcm.sent).toHaveLength(1);
    expect(fcm.sent[0]?.tokens).toEqual(['token-1', 'token-2']);
  });
});
