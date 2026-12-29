import type { HttpTransport } from '../client.js';
import type {
  BinaryDownloadResult,
  BulkJobItem,
  IdentityType,
  JsonResponse,
  ManualServiceSubmitParams,
  PaginationQuery,
  PurchasePinsParams,
  PurchaseRechargeCardsParams,
  PurchaseServiceParams,
  ServiceType,
  VerifyBvnParams,
  VerifyCustomerParams,
  VerifyNinParams,
  VirtualAccountProvider,
} from '../types.js';

export class DiscoveryResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1 — Public API discovery metadata */
  info(): Promise<JsonResponse> {
    return this.http.request('', { method: 'GET', auth: false });
  }
}

export class ServicesResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1/services/{type} */
  list(type: ServiceType | string): Promise<JsonResponse> {
    return this.http.request(`/services/${encodeURIComponent(type)}`, { method: 'GET' });
  }

  /** POST /api/v1/services/verify */
  verify(params: VerifyCustomerParams): Promise<JsonResponse> {
    return this.http.request('/services/verify', { method: 'POST', body: params });
  }

  /** POST /api/v1/services/purchase (auto-generates UUID v4 idempotencyKey) */
  purchase(params: PurchaseServiceParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/services/purchase', { method: 'POST', body, idempotent: true });
  }
}

export class IdentityResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1/identity/pricing */
  pricing(): Promise<JsonResponse> {
    return this.http.request('/identity/pricing', { method: 'GET' });
  }

  /** POST /api/v1/identity/bvn */
  verifyBvn(params: VerifyBvnParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/identity/bvn', { method: 'POST', body, idempotent: true });
  }

  /** POST /api/v1/identity/nin */
  verifyNin(params: VerifyNinParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/identity/nin', { method: 'POST', body, idempotent: true });
  }

  /** GET /api/v1/identity/reports */
  listReports(type: IdentityType = 'nin', query: PaginationQuery = {}): Promise<JsonResponse> {
    return this.http.request('/identity/reports', { method: 'GET', query: { type, ...query } });
  }

  /** GET /api/v1/identity/reports/{type}/{id} */
  getReport(type: IdentityType, id: string | number): Promise<JsonResponse> {
    return this.http.request(
      `/identity/reports/${encodeURIComponent(type)}/${encodeURIComponent(String(id))}`,
      { method: 'GET' }
    );
  }

  /** GET /api/v1/identity/slips/{type}/{reportId}/download (returns PDF bytes) */
  downloadSlip(type: IdentityType, reportId: string | number): Promise<BinaryDownloadResult> {
    return this.http.request<BinaryDownloadResult>(
      `/identity/slips/${encodeURIComponent(type)}/${encodeURIComponent(String(reportId))}/download`,
      { method: 'GET', responseType: 'binary' }
    );
  }

  /** GET /api/v1/identity/slips/by-ref/{reference}/download (returns PDF bytes) */
  downloadSlipByRef(reference: string): Promise<BinaryDownloadResult> {
    return this.http.request<BinaryDownloadResult>(
      `/identity/slips/by-ref/${encodeURIComponent(reference)}/download`,
      { method: 'GET', responseType: 'binary' }
    );
  }
}

export class ManualServicesResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1/manual-services/pricing */
  pricing(): Promise<JsonResponse> {
    return this.http.request('/manual-services/pricing', { method: 'GET' });
  }

  /** POST /api/v1/manual-services/upload-id (multipart/form-data) */
  uploadId(
    file: Blob | Uint8Array | Buffer,
    filename = 'document.jpg',
    contentType = 'application/octet-stream'
  ): Promise<JsonResponse> {
    const form = new FormData();
    const blob = file instanceof Blob
      ? file
      : new Blob([new Uint8Array(file)], { type: contentType });
    form.append('file', blob, filename);
    return this.http.request('/manual-services/upload-id', { method: 'POST', formData: form });
  }

  /** POST /api/v1/manual-services/submit */
  submit(params: ManualServiceSubmitParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/manual-services/submit', { method: 'POST', body, idempotent: true });
  }

  /** GET /api/v1/manual-services/history */
  history(query: PaginationQuery & { types?: string } = {}): Promise<JsonResponse> {
    return this.http.request('/manual-services/history', { method: 'GET', query });
  }

  /** GET /api/v1/manual-services/{id} */
  get(id: string | number): Promise<JsonResponse> {
    return this.http.request(`/manual-services/${encodeURIComponent(String(id))}`, { method: 'GET' });
  }

  /** GET /api/v1/manual-services/{id}/proof */
  getProof(id: string | number): Promise<JsonResponse> {
    return this.http.request(`/manual-services/${encodeURIComponent(String(id))}/proof`, { method: 'GET' });
  }
}

export class PinsResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1/pins/available/{serviceId} */
  available(serviceId: string | number): Promise<JsonResponse> {
    return this.http.request(`/pins/available/${encodeURIComponent(String(serviceId))}`, { method: 'GET' });
  }

  /** POST /api/v1/pins/purchase */
  purchase(params: PurchasePinsParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/pins/purchase', { method: 'POST', body, idempotent: true });
  }

  /** POST /api/v1/pins/recharge-cards/purchase */
  purchaseRechargeCards(params: PurchaseRechargeCardsParams): Promise<JsonResponse> {
    const body = this.http.ensureIdempotencyKey(params);
    return this.http.request('/pins/recharge-cards/purchase', { method: 'POST', body, idempotent: true });
  }
}

export class WalletResource {
  constructor(private readonly http: HttpTransport) {}

  /** GET /api/v1/wallet/balance */
  balance(): Promise<JsonResponse> {
    return this.http.request('/wallet/balance', { method: 'GET' });
  }

  /** GET /api/v1/wallet/transactions */
  transactions(query: PaginationQuery & { type?: string; status?: string } = {}): Promise<JsonResponse> {
    return this.http.request('/wallet/transactions', { method: 'GET', query });
  }

  /** GET /api/v1/wallet/transactions/{reference} */
  getTransaction(reference: string): Promise<JsonResponse> {
    return this.http.request(`/wallet/transactions/${encodeURIComponent(reference)}`, { method: 'GET' });
  }

  /** GET /api/v1/wallet/virtual-accounts */
  listVirtualAccounts(): Promise<JsonResponse> {
    return this.http.request('/wallet/virtual-accounts', { method: 'GET' });
  }

  /** POST /api/v1/wallet/virtual-accounts */
  createVirtualAccount(provider: VirtualAccountProvider = 'PAYMENTPOINT'): Promise<JsonResponse> {
    return this.http.request('/wallet/virtual-accounts', { method: 'POST', body: { provider } });
  }
}

export class BulkResource {
  constructor(private readonly http: HttpTransport) {}

  /** POST /api/v1/bulk/jobs (JSON items payload) */
  createJob(items: BulkJobItem[]): Promise<JsonResponse> {
    return this.http.request('/bulk/jobs', { method: 'POST', body: { items } });
  }

  /** POST /api/v1/bulk/jobs (multipart CSV file upload) */
  createJobFromCsv(csvContent: string | Blob | Uint8Array | Buffer, filename = 'batch.csv'): Promise<JsonResponse> {
    const form = new FormData();
    const blob = csvContent instanceof Blob
      ? csvContent
      : new Blob([typeof csvContent === 'string' ? csvContent : new Uint8Array(csvContent)], { type: 'text/csv' });
    form.append('file', blob, filename);
    return this.http.request('/bulk/jobs', { method: 'POST', formData: form });
  }

  /** GET /api/v1/bulk/jobs/{jobId} */
  getJobStatus(jobId: string | number): Promise<JsonResponse> {
    return this.http.request(`/bulk/jobs/${encodeURIComponent(String(jobId))}`, { method: 'GET' });
  }

  /** GET /api/v1/bulk/jobs/{jobId}/download (returns CSV text) */
  downloadResults(jobId: string | number): Promise<string> {
    return this.http.request<string>(`/bulk/jobs/${encodeURIComponent(String(jobId))}/download`, {
      method: 'GET',
      responseType: 'text',
    });
  }
}

export class WebhooksResource {
  constructor(private readonly http: HttpTransport) {}

  /** POST /api/v1/webhook/configure */
  configure(webhookUrl: string): Promise<JsonResponse> {
    return this.http.request('/webhook/configure', { method: 'POST', body: { webhookUrl } });
  }

  /** GET /api/v1/webhook/config */
  getConfig(): Promise<JsonResponse> {
    return this.http.request('/webhook/config', { method: 'GET' });
  }

  /** POST /api/v1/webhook/test */
  test(): Promise<JsonResponse> {
    return this.http.request('/webhook/test', { method: 'POST', body: {} });
  }

  /** POST /api/v1/webhook/regenerate-secret */
  regenerateSecret(): Promise<JsonResponse> {
    return this.http.request('/webhook/regenerate-secret', { method: 'POST', body: {} });
  }

  /** GET /api/v1/webhook/logs */
  logs(limit = 20): Promise<JsonResponse> {
    return this.http.request('/webhook/logs', { method: 'GET', query: { limit } });
  }
}
