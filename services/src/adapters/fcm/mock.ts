import type { FastifyBaseLogger } from 'fastify';
import type { FcmAdapter, FcmPayload, FcmSendResult, MockFcmMessage } from './types.js';

export class MockFcmAdapter implements FcmAdapter {
  readonly sent: MockFcmMessage[] = [];

  constructor(private readonly logger: FastifyBaseLogger) {}

  async send(payload: FcmPayload): Promise<FcmSendResult> {
    this.sent.push(payload);
    this.logger.info(
      { event: payload.event, tokenCount: payload.tokens.length, title: payload.title },
      'mock fcm send',
    );
    return { successCount: payload.tokens.length, failureCount: 0 };
  }
}
