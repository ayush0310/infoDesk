import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../env.js';

/**
 * Media storage. The database stores *keys* (e.g. "floors/ground.svg"), never full URLs,
 * so switching from local disk to S3/R2 only needs new env vars plus copying the files.
 */
export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** Public URL for a key. */
  url(key: string): string;
}

const KEY_PATTERN = /^[a-z0-9][a-z0-9/_.-]*$/i;

export function assertSafeKey(key: string): void {
  if (!KEY_PATTERN.test(key) || key.includes('..') || key.includes('//')) {
    throw new Error(`Unsafe media key: ${key}`);
  }
}

function joinUrl(base: string, key: string): string {
  return `${base.replace(/\/+$/, '')}/${key}`;
}

export class LocalDiskStorage implements Storage {
  constructor(
    private readonly dir: string,
    private readonly publicUrl: string,
  ) {}

  async put(key: string, body: Buffer): Promise<void> {
    assertSafeKey(key);
    const file = path.join(this.dir, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }

  async delete(key: string): Promise<void> {
    assertSafeKey(key);
    await rm(path.join(this.dir, key), { force: true });
  }

  url(key: string): string {
    return joinUrl(this.publicUrl, key);
  }
}

function createStorage(): Storage {
  switch (env.MEDIA_DRIVER) {
    case 'local':
      return new LocalDiskStorage(env.MEDIA_DIR, env.MEDIA_PUBLIC_URL);
    case 's3':
      // Implemented in phase 5 together with admin uploads.
      throw new Error('MEDIA_DRIVER=s3 is not implemented yet');
  }
}

export const storage: Storage = createStorage();

/** Turn a stored media key into a public URL. Absolute URLs pass through unchanged. */
export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  return storage.url(key);
}
