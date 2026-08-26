import type { NotifyEvent } from '../../shared/types.js';

export interface FcmPayload {
  event: NotifyEvent;
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface FcmSendResult {
  successCount: number;
  failureCount: number;
}

export interface FcmAdapter {
  send(payload: FcmPayload): Promise<FcmSendResult>;
}

export type MockFcmMessage = FcmPayload;
