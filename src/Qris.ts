import { HttpClient } from './HttpClient';
import { validateFields } from './validation';
import { ValidationError } from './errors';
import type {
  ApiResponse,
  QrisCancelParams,
  QrisGenerateParams,
  QrisQueryParams,
} from './types';

const REF_NO_PATTERN = /^[a-zA-Z0-9_-]{5,50}$/;
const ISO8601_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

/** QRIS MPM API (services 47, 51, 77). */
export class Qris {
  constructor(private readonly http: HttpClient) {}

  /** Generate a QRIS MPM code. Service 47. */
  async generate(params: QrisGenerateParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        partnerReferenceNo: { required: true, pattern: REF_NO_PATTERN },
        amount: { object: true, required: true },
        validityPeriod: {
          required: params.additionalInfo?.isStatic === false,
          pattern: ISO8601_PATTERN,
        },
        additionalInfo: { object: true, required: true },
      },
      'generate',
    );
    if (!params.amount.value || !/^\d+(\.\d{1,2})?$/.test(params.amount.value)) {
      throw new ValidationError(
        'generate validation failed: amount.value must be numeric with up to 2 decimals',
      );
    }
    if (typeof params.additionalInfo.isStatic !== 'boolean') {
      throw new ValidationError('generate validation failed: additionalInfo.isStatic must be boolean');
    }

    return this.http.request({
      method: 'POST',
      path: '/v1.0/qr/qr-mpm-generate',
      body: params as unknown as Record<string, unknown>,
      externalId: `qris-${params.partnerReferenceNo}`,
    });
  }

  /** Query QRIS payment status. Service 51. */
  async query(params: QrisQueryParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        originalPartnerReferenceNo: { required: true, pattern: REF_NO_PATTERN },
        serviceCode: { required: true },
        additionalInfo: { object: true, required: true },
      },
      'query',
    );
    if (!params.additionalInfo.contractId) {
      throw new ValidationError('query validation failed: additionalInfo.contractId is required');
    }

    return this.http.request({
      method: 'POST',
      path: '/v1.0/qr/qr-mpm-query',
      body: params as unknown as Record<string, unknown>,
      externalId: `qris-query-${params.originalPartnerReferenceNo}`,
    });
  }

  /** Cancel a QRIS transaction. Service 77. */
  async cancel(params: QrisCancelParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        originalPartnerReferenceNo: { required: true, pattern: REF_NO_PATTERN },
        reason: { required: true },
        additionalInfo: { object: true, required: true },
      },
      'cancel',
    );
    if (!params.additionalInfo.contractId) {
      throw new ValidationError('cancel validation failed: additionalInfo.contractId is required');
    }

    return this.http.request({
      method: 'POST',
      path: '/v1.0/qr/qr-mpm-cancel',
      body: params as unknown as Record<string, unknown>,
      externalId: `qris-cancel-${params.originalPartnerReferenceNo}`,
    });
  }
}
