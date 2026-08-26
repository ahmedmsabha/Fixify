import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import type { FastifyPluginAsync } from 'fastify';
import { AppError } from '../../shared/errors.js';
import { parseImageKind } from './validation.js';

export const uploadRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Params: { ticketId: string; kind: string } }>(
    '/tickets/:ticketId/:kind',
    async (request, reply) => {
      const kind = parseImageKind(request.params.kind);
      const authorization = request.headers.authorization;
      if (!authorization?.startsWith('Bearer ')) {
        throw new AppError(401, 'unauthenticated', 'Missing Sanctum bearer token');
      }

      const file = await request.file();
      if (!file) {
        throw new AppError(400, 'missing_file', 'Expected a multipart file field named file');
      }

      let buffer: Buffer;
      try {
        buffer = await file.toBuffer();
      } catch {
        throw new AppError(413, 'file_too_large', `Image must be at most ${app.env.MAX_UPLOAD_BYTES} bytes`);
      }

      const result = await app.uploads.upload({
        ticketId: request.params.ticketId,
        kind,
        bearerToken: authorization.slice('Bearer '.length),
        buffer,
        mimeType: file.mimetype,
        originalName: file.filename,
        maxBytes: app.env.MAX_UPLOAD_BYTES,
      });

      return reply.code(201).send(result);
    },
  );
};

export const fileRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { '*': string } }>('/files/*', async (request, reply) => {
    const relativePath = request.params['*'];
    const absolute = app.storage.resolveAbsolutePath(relativePath);
    try {
      await access(absolute);
    } catch {
      throw new AppError(404, 'not_found', 'File not found');
    }

    return reply.type(guessMime(absolute)).send(createReadStream(absolute));
  });
};

function guessMime(filename: string): string {
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
