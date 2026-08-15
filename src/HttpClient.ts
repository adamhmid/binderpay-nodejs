import { BinderPayError, TransportError } from './errors';
import { buildStringToSign, generateTimestamp, signStringToSign } from './Signature';

export interface RequestOptions {
  method: string;
  /** API path, e.g. "/v1.0/transfer-va/create-va". */
  path: string;
  /** JSON body object. */
  body: Record<string, unknown>;
  /** Unique idempotency ID for X-EXTERNAL-ID. */
  externalId: string;
  timestamp?: string;
}

export interface HttpClientConfig {
  partnerId: string;
  channelId: string;
  privateKey: string | Buffer;
  baseUrl: string;
  /** Injectable fetch for tests. */
  fetchFn?: typeof fetch;
}

/**
 * Thin HTTP layer over native fetch that attaches SNAP headers
 * and the RSA-SHA256 signature automatically.
 */
export class HttpClient {
  readonly config: HttpClientConfig;

  constructor(config: HttpClientConfig) {
    this.config = config;
  }

  async request<T>(options: RequestOptions): Promise<T> {
    const timestamp = options.timestamp ?? generateTimestamp();
    const bodyJson = JSON.stringify(options.body);
    const stringToSign = buildStringToSign(
      options.method,
      options.path,
      bodyJson,
      timestamp,
    );
    const signature = signStringToSign(stringToSign, this.config.privateKey);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-TIMESTAMP': timestamp,
      'X-SIGNATURE': signature,
      'X-PARTNER-ID': this.config.partnerId,
      'X-EXTERNAL-ID': options.externalId,
      'CHANNEL-ID': this.config.channelId,
    };

    const fetchFn = this.config.fetchFn ?? fetch;
    let res: Response;
    try {
      res = await fetchFn(`${this.config.baseUrl}${options.path}`, {
        method: options.method,
        headers,
        body: options.method === 'GET' ? undefined : bodyJson,
      });
    } catch (error) {
      throw new TransportError(
        `BinderPay API connection error: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }

    const raw = await res.text();
    let data: unknown = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = raw;
    }

    if (!res.ok) {
      const rc =
        data && typeof data === 'object' && 'responseCode' in data
          ? String((data as { responseCode: unknown }).responseCode)
          : undefined;
      throw new BinderPayError(
        `BinderPay API error (${res.status})` +
          (rc ? ` [${rc}]` : '') +
          (data && typeof data === 'object' && 'responseMessage' in data
            ? `: ${String((data as { responseMessage: unknown }).responseMessage)}`
            : ''),
        { status: res.status, responseCode: rc, responseBody: data },
      );
    }

    return data as T;
  }
}
