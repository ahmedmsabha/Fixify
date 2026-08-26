import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { assertValidUpload, parseImageKind } from '../src/modules/uploads/validation.js';
import { AppError } from '../src/shared/errors.js';
import { buildMultipart } from './helpers/multipart.js';
import { createMockLaravel } from './helpers/mock-laravel.js';

const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('upload validation', () => {
  it('rejects unsupported mime types', () => {
    expect(() =>
      assertValidUpload({ mimeType: 'application/pdf', size: 10, maxBytes: 100 }),
    ).toThrow(AppError);
  });

  it('rejects oversized files', () => {
    try {
      assertValidUpload({ mimeType: 'image/jpeg', size: 20, maxBytes: 10 });
      expect.fail('expected throw');
    } catch (error) {
      expect(error).toMatchObject({ statusCode: 413, code: 'file_too_large' });
    }
  });

  it('parses before/after kind', () => {
    expect(parseImageKind('before')).toBe('before');
    expect(parseImageKind('after')).toBe('after');
    expect(() => parseImageKind('side')).toThrow(AppError);
  });
});

describe('POST /uploads/tickets/:id/:kind', () => {
  it('requires a bearer token', async () => {
    const app = await buildApp({ laravel: createMockLaravel() });
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/uploads/tickets/42/after',
    });
    expect(response.statusCode).toBe(401);
  });

  it('stores the file and patches Laravel', async () => {
    const laravel = createMockLaravel();
    const tmp = await mkdtemp(path.join(os.tmpdir(), 'fixify-uploads-'));
    const app = await buildApp({
      laravel,
      env: { UPLOAD_DIR: tmp, PUBLIC_BASE_URL: 'http://127.0.0.1:3001' },
    });
    apps.push(app);

    const file = buildMultipart({
      filename: 'after.jpg',
      contentType: 'image/jpeg',
      body: Buffer.from([0xff, 0xd8, 0xff, 0xd9, 0x00, 0x01]),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/tickets/42/after',
      headers: { ...file.headers, authorization: 'Bearer sanctum-token' },
      payload: file.payload,
    });

    expect(response.statusCode).toBe(201);
    const body = response.json() as { url: string; kind: string; path: string };
    expect(body.kind).toBe('after');
    expect(body.url).toContain('/files/42/');
    expect(laravel.canUpload).toHaveBeenCalledWith('42', 'sanctum-token');
    expect(laravel.attachImages).toHaveBeenCalledWith('42', {
      after_image: body.url,
    });
  });
});
