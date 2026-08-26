import { AppError } from '../../shared/errors.js';
import { ALLOWED_IMAGE_MIME_TYPES, type AllowedImageMime, type ImageKind } from '../../shared/types.js';

export function isAllowedImageMime(mimeType: string): mimeType is AllowedImageMime {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function assertValidUpload(input: {
  mimeType: string;
  size: number;
  maxBytes: number;
}): void {
  if (!isAllowedImageMime(input.mimeType)) {
    throw new AppError(415, 'unsupported_media_type', 'Only jpeg, png, and webp images are allowed');
  }
  if (input.size > input.maxBytes) {
    throw new AppError(413, 'file_too_large', `Image must be at most ${input.maxBytes} bytes`);
  }
  if (input.size === 0) {
    throw new AppError(400, 'empty_file', 'Uploaded file is empty');
  }
}

export function parseImageKind(kind: string): ImageKind {
  if (kind === 'before' || kind === 'after') {
    return kind;
  }
  throw new AppError(400, 'invalid_kind', 'Image kind must be before or after');
}
