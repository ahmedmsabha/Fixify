export interface StoredFile {
  relativePath: string;
  publicUrl: string;
  mimeType: string;
  size: number;
}

export interface StorageAdapter {
  save(input: {
    ticketId: string;
    kind: 'before' | 'after';
    buffer: Buffer;
    mimeType: string;
    originalName: string;
  }): Promise<StoredFile>;
  resolveAbsolutePath(relativePath: string): string;
}
