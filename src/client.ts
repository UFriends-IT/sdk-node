import crypto from 'node:crypto';
import { UfriendsApiError } from './errors.js';
import type { BinaryDownloadResult, JsonResponse, UfriendsClientOptions } from './types.js';

export const DEFAULT_BASE_URL = 'https://www.ufriends.com.ng/api/v1';

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  auth?: boolean;
  formData?: FormData;
  responseType?: 'json' | 'binary' | 'text';
  idempotent?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseContentDispositionFilename(header: string | null): string | undefined {
  if (!header) return undefined;
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header);
  return match ? decodeURIComponent(match[1].replace(/"$/g, '').trim()) : undefined;
}

export class HttpTransport {
  public readonly apiKey: string;
  public readonly baseUrl: string;
  public readonly isSandbox: boolean;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(apiKey: string, options: UfriendsClientOptions = {}) {
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
      throw new Error('Ufriends API key is required (use sk_test_... for Sandbox or sk_live_... for Live).');
    }
    this.apiKey = apiKey.trim();
    this.isSandbox = this.apiKey.startsWith('sk_test_');
    this.baseUrl = String(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 400;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = options.defaultHeaders ?? {};

    if (typeof this.fetchImpl !== 'function') {
      throw new Error('Global fetch is unavailable. Use Node.js 18+ or pass a custom fetch option.');
    }
  }

  public ensureIdempotencyKey<T extends Record<string, unknown>>(payload: T): T {
    if (payload && typeof payload === 'object' && !payload.idempotencyKey) {
      return { ...payload, idempotencyKey: crypto.randomUUID() };
    }
    return payload;
  }

  public async request<T = JsonResponse>(path: string, opts: RequestOptions = {}): Promise<T> {
    const method = (opts.method ?? 'GET').toUpperCase();
    const responseType = opts.responseType ?? 'json';
    const cleanPath = path === '' ? '' : path.startsWith('/') ? path : `/${path}`;
    let url = `${this.baseUrl}${cleanPath}`;

    if (opts.query) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(opts.query)) {
        if (v !== undefined && v !== null && String(v) !== '') {
          qs.set(k, String(v));
        }
      }
      const queryStr = qs.toString();
      if (queryStr) {
        url += (url.includes('?') ? '&' : '?') + queryStr;
      }
    }

    const canRetry = method === 'GET' || Boolean(opts.idempotent);
    const maxAttempts = canRetry ? this.maxRetries + 1 : 1;

    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const headers: Record<string, string> = {
          'User-Agent': '@ufriends/sdk/1.0.0',
          ...this.defaultHeaders,
          ...(opts.headers ?? {}),
        };

        if (opts.auth !== false) {
          headers.Authorization = `Bearer ${this.apiKey}`;
        }

        if (responseType === 'json') {
          headers.Accept = 'application/json';
        }

        let body: BodyInit | undefined;
        if (opts.formData) {
          body = opts.formData;
        } else if (opts.body !== undefined && ['POST', 'PUT', 'PATCH'].includes(method)) {
          headers['Content-Type'] = 'application/json';
          body = JSON.stringify(opts.body);
        }

        const res = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (!res.ok) {
          const text = await res.text().catch(() => '');
          let parsed: unknown = undefined;
          try {
            parsed = text ? JSON.parse(text) : undefined;
          } catch {
            parsed = { message: text || `HTTP ${res.status}` };
          }
          const msg =
            (parsed && typeof parsed === 'object' && ('message' in parsed || 'error' in parsed)
              ? String((parsed as any).message || (parsed as any).error)
              : `Ufriends API error (HTTP ${res.status})`);

          const apiError = new UfriendsApiError(msg, res.status, parsed);
          if (attempt < maxAttempts && RETRYABLE_STATUSES.has(res.status)) {
            const retryAfterSec = Number(res.headers.get('retry-after') || apiError.retryAfter || 0);
            const delayMs = retryAfterSec > 0
              ? Math.min(retryAfterSec * 1000, 10_000)
              : this.retryBaseDelayMs * Math.pow(2, attempt - 1);
            await sleep(delayMs);
            continue;
          }
          throw apiError;
        }

        if (responseType === 'binary') {
          const arr = new Uint8Array(await res.arrayBuffer());
          const result: BinaryDownloadResult = {
            data: arr,
            contentType: res.headers.get('content-type') || 'application/octet-stream',
            filename: parseContentDispositionFilename(res.headers.get('content-disposition')),
          };
          return result as T;
        }

        if (responseType === 'text') {
          return (await res.text()) as T;
        }

        return (await res.json()) as T;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        if (err instanceof UfriendsApiError) {
          throw err;
        }
        if (attempt < maxAttempts) {
          await sleep(this.retryBaseDelayMs * Math.pow(2, attempt - 1));
          continue;
        }
        if ((err as Error)?.name === 'AbortError') {
          throw new UfriendsApiError(`Request timed out after ${this.timeoutMs}ms`, 408);
        }
        throw err;
      }
    }

    throw lastError;
  }
}
