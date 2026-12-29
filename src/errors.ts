export interface UfriendsErrorPayload {
  status?: number;
  message?: string;
  error?: string;
  errorCode?: number;
  retryAfter?: number;
  requiredScope?: string;
  dailyLimit?: number;
  dailySpent?: number;
  remaining?: number;
  [key: string]: unknown;
}

export class UfriendsApiError extends Error {
  public readonly statusCode: number;
  public readonly errorCode?: number;
  public readonly retryAfter?: number;
  public readonly requiredScope?: string;
  public readonly dailyLimit?: number;
  public readonly dailySpent?: number;
  public readonly remaining?: number;
  public readonly raw?: unknown;

  constructor(message: string, statusCode: number, payload?: UfriendsErrorPayload | unknown) {
    super(message);
    this.name = 'UfriendsApiError';
    this.statusCode = statusCode;
    this.raw = payload;

    if (payload && typeof payload === 'object') {
      const p = payload as UfriendsErrorPayload;
      this.errorCode = typeof p.errorCode === 'number' ? p.errorCode : undefined;
      this.retryAfter = typeof p.retryAfter === 'number' ? p.retryAfter : undefined;
      this.requiredScope = typeof p.requiredScope === 'string' ? p.requiredScope : undefined;
      this.dailyLimit = typeof p.dailyLimit === 'number' ? p.dailyLimit : undefined;
      this.dailySpent = typeof p.dailySpent === 'number' ? p.dailySpent : undefined;
      this.remaining = typeof p.remaining === 'number' ? p.remaining : undefined;
    }

    Object.setPrototypeOf(this, new.target.prototype);
  }

  get isRateLimit(): boolean {
    return this.statusCode === 429 || this.errorCode === 4029;
  }

  get isScopeError(): boolean {
    return this.errorCode === 4034;
  }

  get isSpendLimitError(): boolean {
    return this.errorCode === 4035;
  }

  get isSandboxRestriction(): boolean {
    return this.errorCode === 4033;
  }
}
