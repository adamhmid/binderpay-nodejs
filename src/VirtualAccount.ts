import { HttpClient } from './HttpClient';
import { validateFields } from './validation';
import { ValidationError } from './errors';
import { VA_CHANNELS } from './types';
import type {
  ApiResponse,
  VACreateParams,
  VADeleteParams,
  VAInquiryParams,
  VAStatusParams,
} from './types';

const TRX_ID_PATTERN = /^[a-zA-Z0-9_-]{5,50}$/;
const NUMERIC_PATTERN = /^\d{1,14}(\.\d{1,2})?$/;
const ISO8601_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

/** Virtual Account API (services 27, 30, 26, 31). */
export class VirtualAccount {
  constructor(private readonly http: HttpClient) {}

  /** Create a new Virtual Account. Service 27. */
  async create(params: VACreateParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        virtualAccountName: { required: true, min: 5, max: 24 },
        trxId: { required: true, pattern: TRX_ID_PATTERN },
        totalAmount: { object: true, required: params.virtualAccountTrxType !== 'O' },
        virtualAccountTrxType: { required: true, allowed: ['C', 'O', 'R'] },
        expiredDate: {
          required: params.virtualAccountTrxType !== 'O',
          pattern: ISO8601_PATTERN,
        },
        additionalInfo: { object: true, required: true },
      },
      'createVA',
    );
    if (params.totalAmount && !NUMERIC_PATTERN.test(params.totalAmount.value)) {
      throw new ValidationError('createVA validation failed: totalAmount.value must be 1-14 digits with optional 2 decimal places');
    }
    if (params.customerNo !== undefined && !/^\d{3,14}$/.test(params.customerNo)) {
      throw new ValidationError('createVA validation failed: customerNo must be 3-14 digits');
    }
    this.validateChannel(params.additionalInfo.channel, 'createVA');

    return this.http.request({
      method: 'POST',
      path: '/v1.0/transfer-va/create-va',
      body: params as unknown as Record<string, unknown>,
      externalId: `create-${params.trxId}`,
    });
  }

  /** Check whether a VA is active. Service 30. */
  async inquiry(params: VAInquiryParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        trxId: { required: true, pattern: TRX_ID_PATTERN },
        additionalInfo: { object: true, required: true },
      },
      'inquiryVA',
    );
    if (!params.additionalInfo.contractId) {
      throw new ValidationError('inquiryVA validation failed: additionalInfo.contractId is required');
    }

    return this.http.request({
      method: 'POST',
      path: '/v1.0/transfer-va/inquiry-va',
      body: params as unknown as Record<string, unknown>,
      externalId: `inquiry-${params.trxId}`,
    });
  }

  /** Check payment status of a VA. Service 26. */
  async status(params: VAStatusParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        virtualAccountNo: { required: true },
        trxId: { required: true, pattern: TRX_ID_PATTERN },
        additionalInfo: { object: true, required: true },
      },
      'inquiryStatus',
    );
    if (!params.additionalInfo.contractId) {
      throw new ValidationError('inquiryStatus validation failed: additionalInfo.contractId is required');
    }
    this.validateChannel(params.additionalInfo.channel, 'inquiryStatus');

    return this.http.request({
      method: 'POST',
      path: '/v1.0/transfer-va/status',
      body: params as unknown as Record<string, unknown>,
      externalId: `status-${params.trxId}`,
    });
  }

  /** Delete/cancel a VA. Service 31. */
  async delete(params: VADeleteParams): Promise<ApiResponse> {
    validateFields(
      params as unknown as Record<string, unknown>,
      {
        trxId: { required: true, pattern: TRX_ID_PATTERN },
        virtualAccountNo: { required: true },
        additionalInfo: { object: true, required: true },
      },
      'deleteVA',
    );
    if (!params.additionalInfo.contractId) {
      throw new ValidationError('deleteVA validation failed: additionalInfo.contractId is required');
    }
    this.validateChannel(params.additionalInfo.channel, 'deleteVA');

    return this.http.request({
      method: 'DELETE',
      path: '/v1.0/transfer-va/delete-va',
      body: params as unknown as Record<string, unknown>,
      externalId: `delete-${params.trxId}`,
    });
  }

  private validateChannel(channel: string, type: string): void {
    if (!VA_CHANNELS.includes(channel as (typeof VA_CHANNELS)[number])) {
      throw new ValidationError(
        `${type} validation failed: additionalInfo.channel must be one of: ${VA_CHANNELS.join(', ')}`,
      );
    }
  }
}
