import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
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

/** S3 or any S3-compatible store (Cloudflare R2, MinIO). MEDIA_PUBLIC_URL is the bucket's public URL. */
export class S3Storage implements Storage {
  private readonly client = new S3Client({
    region: env.S3_REGION,
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
  });

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    assertSafeKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=604800',
      }),
    );
  }

  async delete(key: string): Promise<void> {
    assertSafeKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  }

  url(key: string): string {
    return joinUrl(env.MEDIA_PUBLIC_URL, key);
  }
}

function createStorage(): Storage {
  return env.MEDIA_DRIVER === 's3'
    ? new S3Storage()
    : new LocalDiskStorage(env.MEDIA_DIR, env.MEDIA_PUBLIC_URL);
}

export const storage: Storage = createStorage();

/** Turn a stored media key into a public URL. Absolute URLs pass through unchanged. */
export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  return storage.url(key);
}
