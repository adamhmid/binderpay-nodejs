import * as crypto from 'crypto';
import { hashBody, verifyStringToSign } from './Signature';
import { ValidationError } from './errors';

export const SIGNATURE_PATH_VA_PAYMENT = '/v1.0/transfer-va/payment';
export const SIGNATURE_PATH_QRIS_NOTIFY = '/v1.0/qr/qr-mpm-notify';

/** Headers a merchant receives on a BinderPay callback. */
export type CallbackHeaders = Record<string, string | string[] | undefined>;

export interface VACallback {
  type: 'va';
  partnerServiceId: string;
  customerNo?: string;
  virtualAccountNo: string;
  virtualAccountName: string;
  trxId: string;
  paymentRequestId?: string;
  paidAmount: { value: string; currency: string };
  trxDateTime?: string;
  referenceNo?: string | number;
  additionalInfo: {
    channel?: string;
    contractId: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface QrisCallback {
  type: 'qris';
  originalReferenceNo: string;
  originalPartnerReferenceNo: string;
  latestTransactionStatus: string;
  amount: { value: string; currency: string };
  additionalInfo: {
    channel?: string;
    contractId: string;
    brandName?: string;
    rrn?: string;
    buyerRef?: string;
    nmid?: string;
    terminalId?: string | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export type ParsedCallback = VACallback | QrisCallback;

export const VA_REQUIRED_FIELDS = [
  'partnerServiceId',
  'virtualAccountNo',
  'virtualAccountName',
  'trxId',
  'paidAmount',
] as const;

export const QRIS_REQUIRED_FIELDS = [
  'originalReferenceNo',
  'originalPartnerReferenceNo',
  'latestTransactionStatus',
  'amount',
] as const;

/** Normalize header keys to lowercase and array values to string */
function normalizeHeaders(headers: CallbackHeaders): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined && value !== null) {
      normalized[key.toLowerCase()] = Array.isArray(value) ? value[0] ?? '' : String(value);
    }
  }
  return normalized;
}

/**
 * Validate that the given public key is present and a valid RSA public key.
 *
 * @param publicKey PEM string or Buffer
 * @throws ValidationError
 */
export function validatePublicKey(publicKey: unknown): void {
  if (publicKey === null || publicKey === undefined || publicKey === false || publicKey === '') {
    throw new ValidationError('Public key is required and cannot be empty or false');
  }

  if (typeof publicKey !== 'string' && !Buffer.isBuffer(publicKey)) {
    throw new ValidationError('Public key must be a PEM string or Buffer');
  }

  try {
    crypto.createPublicKey(publicKey);
  } catch (err) {
    throw new ValidationError(
      `Invalid RSA public key provided: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * Verify a standard VA or QRIS callback without manually supplying its signed path.
 *
 * The raw body and signature are checked against both confirmed BinderPay callback
 * paths. This method is intended for a shared merchant callback route.
 *
 * @param headers Callback headers
 * @param rawBody Raw request body exactly as received (must not be re-serialized)
 * @param publicKey BinderPay public key (PEM string or Buffer)
 * @param httpMethod HTTP method of the callback endpoint, default "POST"
 * @param now Reference timestamp for validation window (default current time)
 */
export function verifyCallbackSignature(
  headers: CallbackHeaders,
  rawBody: string,
  publicKey: string | Buffer,
  httpMethod = 'POST',
  now?: Date,
): boolean {
  validatePublicKey(publicKey);

  for (const path of [SIGNATURE_PATH_VA_PAYMENT, SIGNATURE_PATH_QRIS_NOTIFY]) {
    if (verifyCallbackSignatureForPath(headers, rawBody, path, publicKey, httpMethod, now)) {
      return true;
    }
  }
  return false;
}

/**
 * Verify a callback using an explicitly supplied signed path.
 *
 * Use this method when the callback type/path is known by the route or integration.
 *
 * @param headers Raw callback headers
 * @param rawBody Raw request body exactly as received (must not be re-serialized)
 * @param path Full signed path, e.g. "/v1.0/transfer-va/payment"
 * @param publicKey BinderPay public key (PEM string or Buffer)
 * @param httpMethod HTTP method of the callback endpoint, default "POST"
 * @param now Reference timestamp for validation window (default current time)
 */
export function verifyCallbackSignatureForPath(
  headers: CallbackHeaders,
  rawBody: string,
  path: string,
  publicKey: string | Buffer,
  httpMethod = 'POST',
  now?: Date,
): boolean {
  validatePublicKey(publicKey);

  const normalized = normalizeHeaders(headers);
  const timestamp = normalized['x-timestamp'];
  const signature = normalized['x-signature'];

  if (!timestamp || !signature) {
    throw new ValidationError('Callback missing X-TIMESTAMP or X-SIGNATURE header');
  }

  const callbackTime = new Date(timestamp).getTime();
  if (Number.isNaN(callbackTime)) {
    throw new ValidationError('Callback X-TIMESTAMP must be a valid ISO-8601 timestamp');
  }

  const referenceTime = (now ?? new Date()).getTime();
  if (Math.abs(Math.floor((referenceTime - callbackTime) / 1000)) > 300) {
    throw new ValidationError('Callback X-TIMESTAMP is outside the allowed ±5 minute window');
  }

  const stringToSign = [httpMethod.toUpperCase(), path, hashBody(rawBody), timestamp].join(':');
  return verifyStringToSign(stringToSign, signature, publicKey);
}

/**
 * Validate the structure of a VA or QRIS callback payload, auto-detecting the type.
 *
 * Detection is by the type-specific field: VA callbacks carry `trxId`, QRIS
 * callbacks carry `originalReferenceNo`. Both field sets are disjoint.
 *
 * @param payload Raw parsed JSON object
 */
export function parseCallback(payload: unknown): ParsedCallback {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw new ValidationError('Callback payload must be a JSON object');
  }

  const body = payload as Record<string, unknown>;
  const isQris = body.originalReferenceNo !== undefined && body.originalReferenceNo !== null && body.originalReferenceNo !== '';
  const isVa = body.trxId !== undefined && body.trxId !== null && body.trxId !== '';

  if (!isVa && !isQris) {
    throw new ValidationError(
      'Callback payload must be a VA callback (trxId) or a QRIS callback (originalReferenceNo)',
    );
  }

  const type: 'va' | 'qris' = isQris ? 'qris' : 'va';
  const fields = isQris ? QRIS_REQUIRED_FIELDS : VA_REQUIRED_FIELDS;

  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      throw new ValidationError(`${type} callback missing required field: ${field}`);
    }
  }

  const additionalInfo = body.additionalInfo as Record<string, unknown> | undefined;
  if (!additionalInfo || typeof additionalInfo !== 'object' || !additionalInfo.contractId) {
    throw new ValidationError(`${type} callback missing required field: additionalInfo.contractId`);
  }

  return {
    ...body,
    type,
  } as ParsedCallback;
}

/**
 * SNAP success acknowledgement for a VA or QRIS callback.
 *
 * @param type Callback type ('va' | 'qris'), as returned by parseCallback()
 */
export function successResponse(type: 'va' | 'qris' | string): { responseCode: string; responseMessage: string } {
  let responseCode: string;
  switch (type) {
    case 'va':
      responseCode = '2002500';
      break;
    case 'qris':
      responseCode = '2005200';
      break;
    default:
      throw new ValidationError(`Unsupported callback type: ${type}`);
  }

  return { responseCode, responseMessage: 'Successful' };
}
