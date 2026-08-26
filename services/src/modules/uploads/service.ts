import type { LaravelApi } from '../../clients/laravel.js';
import type { StorageAdapter } from '../../adapters/storage/types.js';
import { AppError } from '../../shared/errors.js';
import type { ImageKind } from '../../shared/types.js';
import { assertValidUpload } from './validation.js';

export interface UploadImageInput {
  ticketId: string;
  kind: ImageKind;
  bearerToken: string;
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  maxBytes: number;
}

export class UploadService {
  constructor(
    private readonly laravel: LaravelApi,
    private readonly storage: StorageAdapter,
  ) {}

  async upload(input: UploadImageInput) {
    const permission = await this.laravel.canUpload(input.ticketId, input.bearerToken);
    if (!permission.allowed) {
      throw new AppError(403, 'upload_forbidden', 'You cannot upload this image for the ticket');
    }

    if (input.kind === 'after' && permission.kind === 'resident_optional') {
      throw new AppError(403, 'upload_forbidden', 'Residents cannot upload after-repair images');
    }

    assertValidUpload({
      mimeType: input.mimeType,
      size: input.buffer.length,
      maxBytes: input.maxBytes,
    });

    const stored = await this.storage.save({
      ticketId: input.ticketId,
      kind: input.kind,
      buffer: input.buffer,
      mimeType: input.mimeType,
      originalName: input.originalName,
    });

    await this.laravel.attachImages(input.ticketId, {
      [input.kind === 'before' ? 'before_image' : 'after_image']: stored.publicUrl,
    });

    return {
      url: stored.publicUrl,
      path: stored.relativePath,
      kind: input.kind,
      mimeType: stored.mimeType,
      size: stored.size,
    };
  }
}
