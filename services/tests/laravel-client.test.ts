import { describe, expect, it, vi } from 'vitest';
import { LaravelClient } from '../src/clients/laravel.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === null ? '' : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function clientWithFetch(fetchImpl: typeof fetch): LaravelClient {
  return new LaravelClient({
    baseUrl: 'http://laravel.test',
    serviceKey: 'test-service-key-16',
    timeoutMs: 1000,
    fetchImpl,
  });
}

describe('LaravelClient error mapping', () => {
  it('returns null when resident is not found', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(404, { message: 'Not found' }));
    const client = clientWithFetch(fetchImpl);
    await expect(client.findResidentByPhone('+966500000000')).resolves.toBeNull();
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain('/api/internal/residents/by-phone');
  });

  it('maps 409 duplicate_ticket from Laravel', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(409, { code: 'duplicate_ticket', message: 'Active ticket exists' }),
    );
    const client = clientWithFetch(fetchImpl);

    await expect(
      client.createTicket({
        resident_id: 1,
        fault_type_id: 3,
        description: 'leak',
        created_via: 'whatsapp',
      }),
    ).rejects.toMatchObject({
      name: 'LaravelApiError',
      statusCode: 409,
      code: 'duplicate_ticket',
    });
  });

  it('maps unknown 409 to conflict', async () => {
    const fetchImpl = vi.fn().mockImplementation(() => jsonResponse(409, { message: 'Conflict' }));
    const client = clientWithFetch(fetchImpl);

    await expect(
      client.createTicket({
        resident_id: 1,
        fault_type_id: 3,
        description: 'leak',
        created_via: 'whatsapp',
      }),
    ).rejects.toMatchObject({ code: 'conflict', statusCode: 409 });
  });

  it('sends the service key and forwards Sanctum bearer on can-upload', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { allowed: true, kind: 'after' }));
    const client = clientWithFetch(fetchImpl);
    await client.canUpload('42', 'sanctum-token');

    const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('X-Service-Key')).toBe('test-service-key-16');
    expect(headers.get('Authorization')).toBe('Bearer sanctum-token');
  });

  it('wraps network failures', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const client = clientWithFetch(fetchImpl);
    await expect(client.listFaultTypes()).rejects.toMatchObject({
      code: 'network_error',
      statusCode: 502,
    });
  });
});
