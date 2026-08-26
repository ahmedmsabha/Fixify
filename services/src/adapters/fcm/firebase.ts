import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getMessaging, type MulticastMessage } from 'firebase-admin/messaging';
import type { FcmAdapter, FcmPayload, FcmSendResult } from './types.js';

export class FirebaseFcmAdapter implements FcmAdapter {
  constructor(serviceAccountJson: string) {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert(JSON.parse(serviceAccountJson) as ServiceAccount),
      });
    }
  }

  async send(payload: FcmPayload): Promise<FcmSendResult> {
    if (payload.tokens.length === 0) {
      return { successCount: 0, failureCount: 0 };
    }

    const message: MulticastMessage = {
      tokens: payload.tokens,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: stringifyData({ event: payload.event, ...payload.data }),
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    };

    const result = await getMessaging().sendEachForMulticast(message);
    return { successCount: result.successCount, failureCount: result.failureCount };
  }
}

function stringifyData(data: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}
