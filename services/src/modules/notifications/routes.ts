import type { FastifyPluginAsync } from 'fastify';
import { AppError } from '../../shared/errors.js';
import { notifyPayloadSchema } from './service.js';

export const notificationRoutes: FastifyPluginAsync = async (app) => {
  app.post('/notify', async (request, reply) => {
    const parsed = notifyPayloadSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(422, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid notify payload');
    }

    const result = await app.notifications.send(parsed.data);
    return reply.code(202).send({
      event: parsed.data.event,
      ...result,
    });
  });
};
