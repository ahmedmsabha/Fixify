import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../../shared/errors.js';
import type { StorageAdapter, StoredFile } from './types.js';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export class LocalDiskStorage implements StorageAdapter {
  constructor(
    private readonly uploadDir: string,
    private readonly publicBaseUrl: string,
  ) {}

  async save(input: {
    ticketId: string;
    kind: 'before' | 'after';
    buffer: Buffer;
    mimeType: string;
    originalName: string;
  }): Promise<StoredFile> {
    const ticketId = sanitizeSegment(input.ticketId);
    const ext = EXTENSIONS[input.mimeType] ?? 'bin';
    const filename = `${input.kind}-${randomUUID()}.${ext}`;
    const relativePath = path.posix.join(ticketId, filename);
    const absoluteDir = path.join(this.uploadDir, ticketId);
    await mkdir(absoluteDir, { recursive: true });
    await writeFile(path.join(absoluteDir, filename), input.buffer);

    return {
      relativePath,
      publicUrl: `${this.publicBaseUrl.replace(/\/$/, '')}/files/${relativePath}`,
      mimeType: input.mimeType,
      size: input.buffer.length,
    };
  }

  resolveAbsolutePath(relativePath: string): string {
    const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
    const absolute = path.resolve(this.uploadDir, normalized);
    const root = path.resolve(this.uploadDir);
    if (absolute !== root && !absolute.startsWith(`${root}${path.sep}`)) {
      throw new AppError(400, 'invalid_path', 'Invalid file path');
    }
    return absolute;
  }
}

function sanitizeSegment(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned) {
    throw new AppError(400, 'invalid_ticket_id', 'Invalid ticket id');
  }
  return cleaned;
}
