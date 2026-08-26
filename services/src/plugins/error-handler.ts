import type { FastifyInstance } from 'fastify';
import { AppError, LaravelApiError } from '../shared/errors.js';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError || error instanceof LaravelApiError) {
      return reply.code(error.statusCode).send({
        error: error.message,
        code: error.code,
      });
    }

    request.log.error(error);
    return reply.code(500).send({
      error: 'Internal server error',
      code: 'internal_error',
    });
  });
}
