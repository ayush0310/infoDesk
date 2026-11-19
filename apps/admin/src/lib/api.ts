/** Small fetch wrapper for /api/admin: sends the CSRF header and turns errors into messages. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: { fieldErrors?: Record<string, string[]>; problems?: string[] },
  ) {
    super(message);
  }
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    ...rest,
    headers: {
      'X-Requested-With': 'infodesk-admin',
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...rest.headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as {
    error?: {
      message?: string;
      issues?: { fieldErrors?: Record<string, string[]> };
      problems?: string[];
    };
  };
  if (!res.ok) {
    throw new ApiError(body.error?.message ?? `Request failed (${res.status})`, res.status, {
      fieldErrors: body.error?.issues?.fieldErrors,
      problems: body.error?.problems,
    });
  }
  return body as T;
}

export interface Uploaded {
  key: string;
  url: string;
  width?: number;
  height?: number;
}

export function uploadMedia(file: File, kind: 'image' | 'floor' | 'audio'): Promise<Uploaded> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  return api<Uploaded>('/media', { method: 'POST', body: form });
}

/** Public URL of a stored media key (local storage serves /media/<key>). */
export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  return /^https?:\/\//.test(key) ? key : `/media/${key}`;
}
