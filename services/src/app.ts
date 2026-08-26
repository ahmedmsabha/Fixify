import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance } from 'fastify';
import { createFcmAdapter, type FcmAdapter } from './adapters/fcm/index.js';
import { LocalDiskStorage } from './adapters/storage/local.js';
import type { StorageAdapter } from './adapters/storage/types.js';
import { createWhatsAppAdapter, type WhatsAppAdapter } from './adapters/whatsapp/index.js';
import { LaravelClient, type LaravelApi } from './clients/laravel.js';
import { loadEnv, type Env } from './config/env.js';
import { healthRoutes } from './modules/health/routes.js';
import { notificationRoutes } from './modules/notifications/routes.js';
import { NotificationService } from './modules/notifications/service.js';
import { fileRoutes, uploadRoutes } from './modules/uploads/routes.js';
import { UploadService } from './modules/uploads/service.js';
import { WhatsAppBot } from './modules/whatsapp/bot.js';
import { MemorySessionStore } from './modules/whatsapp/fsm.js';
import { whatsappRoutes } from './modules/whatsapp/routes.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerServiceAuth } from './plugins/service-auth.js';
import './types/fastify.js';

export interface AppDeps {
  env?: Record<string, string | undefined>;
  laravel?: LaravelApi;
  storage?: StorageAdapter;
  fcm?: FcmAdapter;
  whatsapp?: WhatsAppAdapter;
}

export async function buildApp(deps: AppDeps = {}): Promise<FastifyInstance> {
  const env: Env = loadEnv(deps.env);
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL },
  });

  app.decorateRequest('rawBody', '');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    const raw = typeof body === 'string' ? body : body.toString('utf8');
    request.rawBody = raw;
    try {
      done(null, raw.length ? JSON.parse(raw) : {});
    } catch (error) {
      done(error as Error, undefined);
    }
  });

  await app.register(cors, { origin: true });
  await app.register(multipart, {
    limits: {
      fileSize: env.MAX_UPLOAD_BYTES,
      files: 1,
      fields: 5,
    },
  });
  registerErrorHandler(app);

  const laravel = deps.laravel ?? new LaravelClient({
    baseUrl: env.LARAVEL_BASE_URL,
    serviceKey: env.SERVICE_KEY,
    timeoutMs: env.LARAVEL_TIMEOUT_MS,
  });
  const storage = deps.storage ?? new LocalDiskStorage(env.UPLOAD_DIR, env.PUBLIC_BASE_URL);
  const fcm = deps.fcm ?? createFcmAdapter(env, app.log);
  const whatsapp = deps.whatsapp ?? createWhatsAppAdapter(env, app.log);
  const sessions = new MemorySessionStore(env.SESSION_TTL_MS);

  app.decorate('env', env);
  app.decorate('laravel', laravel);
  app.decorate('storage', storage);
  app.decorate('fcm', fcm);
  app.decorate('whatsapp', whatsapp);
  app.decorate('sessions', sessions);
  app.decorate('uploads', new UploadService(laravel, storage));
  app.decorate('notifications', new NotificationService(fcm));
  app.decorate('bot', new WhatsAppBot(laravel, whatsapp, sessions));

  await app.register(healthRoutes);
  await app.register(fileRoutes);
  await app.register(uploadRoutes, { prefix: '/uploads' });
  await app.register(whatsappRoutes, { prefix: '/webhooks' });
  await app.register(
    async (internal) => {
      registerServiceAuth(internal);
      await internal.register(notificationRoutes);
    },
    { prefix: '/internal' },
  );

  return app;
}
