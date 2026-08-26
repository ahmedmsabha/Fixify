import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../../config/env.js';
import { FirebaseFcmAdapter } from './firebase.js';
import { MockFcmAdapter } from './mock.js';
import type { FcmAdapter } from './types.js';

export function createFcmAdapter(env: Env, logger: FastifyBaseLogger): FcmAdapter {
  if (env.FCM_PROVIDER === 'firebase') {
    return new FirebaseFcmAdapter(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  return new MockFcmAdapter(logger);
}

export type { FcmAdapter, FcmPayload, FcmSendResult, MockFcmMessage } from './types.js';
export { MockFcmAdapter } from './mock.js';
export { FirebaseFcmAdapter } from './firebase.js';
