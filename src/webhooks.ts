import crypto from 'node:crypto';

/**
 * Verify a Ufriends webhook `X-Ufriends-Signature` header using constant-time HMAC-SHA256.
 * Always pass the raw unparsed request body string or Buffer.
 */
export function verifyWebhookSignature(
  rawBody: string | Buffer | Uint8Array,
  signature: string | undefined | null,
  webhookSecret: string | undefined | null
): boolean {
  if (!rawBody || !signature || !webhookSecret) return false;
  const payload = typeof rawBody === 'string' || Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(rawBody);
  const expected = crypto
    .createHmac('sha256', String(webhookSecret))
    .update(payload)
    .digest('hex');
  const sigBuf = Buffer.from(String(signature).trim(), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export interface UfriendsWebhookEvent<T = Record<string, unknown>> {
  event: string;
  timestamp?: string;
  data: T;
  [key: string]: unknown;
}

/**
 * Verify and parse a Ufriends webhook payload in one step.
 * Throws if the HMAC signature is invalid or the JSON is malformed.
 */
export function verifyAndParseWebhook<T = Record<string, unknown>>(
  rawBody: string | Buffer,
  signature: string | undefined | null,
  webhookSecret: string | undefined | null
): UfriendsWebhookEvent<T> {
  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
    throw new Error('Invalid Ufriends webhook signature');
  }
  const text = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  return JSON.parse(text) as UfriendsWebhookEvent<T>;
}
