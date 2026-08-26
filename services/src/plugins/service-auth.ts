import type { FastifyInstance } from 'fastify';
import { AppError } from '../shared/errors.js';

export function registerServiceAuth(app: FastifyInstance): void {
  app.addHook('preHandler', async (request) => {
    const key = request.headers['x-service-key'];
    if (key !== app.env.SERVICE_KEY) {
      throw new AppError(401, 'unauthorized', 'Invalid or missing X-Service-Key');
    }
  });
}
