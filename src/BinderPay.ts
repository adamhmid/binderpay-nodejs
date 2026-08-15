import { HttpClient } from './HttpClient';
import { VirtualAccount } from './VirtualAccount';
import { Qris } from './Qris';
import { BASE_URLS } from './types';
import type { VAChannel } from './types';

export interface BinderPayConfig {
  /** Merchant partner ID (X-PARTNER-ID header). */
  partnerId: string;
  /** PEM-encoded RSA private key (string or Buffer). */
  privateKey: string | Buffer;
  /** Bank channel code (CHANNEL-ID header), e.g. "BCA". */
  channelId: string;
  /** Use production base URL. Default: false (sandbox). */
  isProduction?: boolean;
  /** Custom base URL override. */
  baseUrl?: string;
  /** Injectable fetch for tests. */
  fetchFn?: typeof fetch;
}

/** BinderPay SNAP API client (Virtual Account & QRIS). */
export class BinderPay {
  readonly baseUrl: string;
  readonly virtualAccount: VirtualAccount;
  readonly qris: Qris;
  /** Internal HTTP client (exposed for advanced use). */
  readonly http: HttpClient;

  constructor(config: BinderPayConfig) {
    if (!config.partnerId) throw new Error('partnerId is required');
    if (!config.privateKey) throw new Error('privateKey is required');
    if (!config.channelId) throw new Error('channelId is required');

    this.baseUrl =
      config.baseUrl ?? (config.isProduction ? BASE_URLS.production : BASE_URLS.sandbox);

    this.http = new HttpClient({
      partnerId: config.partnerId,
      channelId: config.channelId,
      privateKey: config.privateKey,
      baseUrl: this.baseUrl,
      fetchFn: config.fetchFn,
    });

    this.virtualAccount = new VirtualAccount(this.http);
    this.qris = new Qris(this.http);
  }
}

export type { VAChannel } from './types';
export { BASE_URLS } from './types';
