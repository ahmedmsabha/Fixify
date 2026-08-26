import type { LaravelApi } from '../clients/laravel.js';
import type { FcmAdapter } from '../adapters/fcm/types.js';
import type { StorageAdapter } from '../adapters/storage/types.js';
import type { WhatsAppAdapter } from '../adapters/whatsapp/types.js';
import type { Env } from '../config/env.js';
import type { NotificationService } from '../modules/notifications/service.js';
import type { UploadService } from '../modules/uploads/service.js';
import type { WhatsAppBot } from '../modules/whatsapp/bot.js';
import type { MemorySessionStore } from '../modules/whatsapp/fsm.js';

declare module 'fastify' {
  interface FastifyInstance {
    env: Env;
    laravel: LaravelApi;
    storage: StorageAdapter;
    fcm: FcmAdapter;
    whatsapp: WhatsAppAdapter;
    sessions: MemorySessionStore;
    uploads: UploadService;
    notifications: NotificationService;
    bot: WhatsAppBot;
  }

  interface FastifyRequest {
    rawBody: string;
  }
}

export {};
