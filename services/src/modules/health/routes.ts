import type { FastifyPluginAsync } from 'fastify';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async () => ({
    status: 'ok',
    service: 'fixify-services',
    providers: {
      whatsapp: app.env.WHATSAPP_PROVIDER,
      fcm: app.env.FCM_PROVIDER,
    },
  }));
};
