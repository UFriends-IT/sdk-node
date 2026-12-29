export type ServiceType =
  | 'airtime'
  | 'data'
  | 'cable'
  | 'electricity'
  | 'exam'
  | 'data_pin'
  | 'recharge_card';

export type IdentityType = 'nin' | 'bvn';

export type VirtualAccountProvider = 'PAYMENTPOINT' | 'PAYSTACK' | 'MONNIFY' | string;

export interface UfriendsClientOptions {
  /** Base URL for Ufriends API v1 (default: https://www.ufriends.com.ng/api/v1) */
  baseUrl?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeoutMs?: number;
  /** Max automatic retries on 429 / 502 / 503 / 504 (default: 2) */
  maxRetries?: number;
  /** Initial retry delay in ms (default: 400) */
  retryBaseDelayMs?: number;
  /** Optional custom fetch implementation */
  fetch?: typeof globalThis.fetch;
  /** Extra headers appended to every request */
  defaultHeaders?: Record<string, string>;
}

export interface BinaryDownloadResult {
  data: Uint8Array;
  contentType: string;
  filename?: string;
}

export interface VerifyCustomerParams {
  serviceId?: number;
  type: 'cable' | 'electricity' | string;
  provider?: string;
  customerNumber?: string;
  recipient?: string;
  meterType?: 'prepaid' | 'postpaid' | string;
  [key: string]: unknown;
}

export interface PurchaseServiceParams {
  serviceId: number;
  recipient: string;
  amount?: number;
  quantity?: number;
  networkType?: string;
  meterType?: string;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface VerifyBvnParams {
  bvn: string;
  slipType?: string;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface VerifyNinParams {
  nin?: string;
  phone?: string;
  lookupMethod?: 'nin' | 'phone' | string;
  slipType?: string;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface ManualServiceSubmitParams {
  serviceType: string;
  details: Record<string, unknown>;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface PurchasePinsParams {
  serviceId: number;
  quantity?: number;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface PurchaseRechargeCardsParams {
  network: 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE' | string;
  denomination: number;
  quantity: number;
  businessName?: string;
  idempotencyKey?: string;
  [key: string]: unknown;
}

export interface BulkJobItem {
  service: string;
  phone: string;
  amount: string | number;
  variation_code?: string;
  network?: string;
  quantity?: string | number;
  network_type?: string;
  iuc_number?: string;
  meter_number?: string;
  meter_type?: string;
}

export type JsonResponse = Record<string, any>;
