import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../../config/env.js';
import { MetaWhatsAppAdapter } from './meta.js';
import { MockWhatsAppAdapter } from './mock.js';
import type { WhatsAppAdapter } from './types.js';

export function createWhatsAppAdapter(env: Env, logger: FastifyBaseLogger): WhatsAppAdapter {
  if (env.WHATSAPP_PROVIDER === 'meta') {
    return new MetaWhatsAppAdapter(env);
  }
  return new MockWhatsAppAdapter(logger);
}

export type { WhatsAppAdapter, WhatsAppListRow, MockWhatsAppMessage } from './types.js';
export { MockWhatsAppAdapter } from './mock.js';
export { MetaWhatsAppAdapter } from './meta.js';
export { verifyMetaSignature } from './signature.js';
