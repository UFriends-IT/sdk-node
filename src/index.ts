import { HttpTransport } from './client.js';
import {
  BulkResource,
  DiscoveryResource,
  IdentityResource,
  ManualServicesResource,
  PinsResource,
  ServicesResource,
  WalletResource,
  WebhooksResource,
} from './resources/index.js';
import { verifyAndParseWebhook, verifyWebhookSignature } from './webhooks.js';
import type { UfriendsClientOptions } from './types.js';

export class UfriendsClient {
  public readonly http: HttpTransport;
  public readonly discovery: DiscoveryResource;
  public readonly services: ServicesResource;
  public readonly identity: IdentityResource;
  public readonly manualServices: ManualServicesResource;
  public readonly pins: PinsResource;
  public readonly wallet: WalletResource;
  public readonly bulk: BulkResource;
  public readonly webhooks: WebhooksResource;

  constructor(apiKey: string, options: UfriendsClientOptions = {}) {
    this.http = new HttpTransport(apiKey, options);
    this.discovery = new DiscoveryResource(this.http);
    this.services = new ServicesResource(this.http);
    this.identity = new IdentityResource(this.http);
    this.manualServices = new ManualServicesResource(this.http);
    this.pins = new PinsResource(this.http);
    this.wallet = new WalletResource(this.http);
    this.bulk = new BulkResource(this.http);
    this.webhooks = new WebhooksResource(this.http);
  }

  get isSandbox(): boolean {
    return this.http.isSandbox;
  }

  static verifyWebhookSignature = verifyWebhookSignature;
  static verifyAndParseWebhook = verifyAndParseWebhook;
}

export const UFriends = UfriendsClient;
export default UfriendsClient;

export { UfriendsApiError } from './errors.js';
export type { UfriendsErrorPayload } from './errors.js';
export { verifyWebhookSignature, verifyAndParseWebhook } from './webhooks.js';
export type { UfriendsWebhookEvent } from './webhooks.js';
export * from './types.js';
export * from './resources/index.js';
