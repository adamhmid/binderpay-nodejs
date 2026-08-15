/** Amount object used across VA & QRIS (value is a numeric string). */
export interface Amount {
  value: string;
  currency: 'IDR' | string;
}

/** SNAP API base environments. */
export const BASE_URLS = {
  sandbox: 'https://api-sandbox.binderpay.id',
  production: 'https://api.binderpay.id',
} as const;

/** Supported VA bank channels. */
export const VA_CHANNELS = [
  'BRI',
  'BNI',
  'MANDIRI',
  'MANDIRIPC',
  'PERMATA',
  'BSI',
  'MUAMALAT',
  'BCA',
  'CIMB',
  'SINARMAS',
  'BNC',
  'MAYBANK',
] as const;

export type VAChannel = (typeof VA_CHANNELS)[number];

/** VA transaction types: C = one-off, O = open recurring, R = close recurring. */
export type VATrxType = 'C' | 'O' | 'R';

// ── Virtual Account ────────────────────────────────────────────────────────

export interface VACreateParams {
  /** Numeric, 3-14 digits. Required when type = O/R; auto-generated for C. */
  customerNo?: string;
  /** 5-24 chars: a-z A-Z 0-9 _ - space. */
  virtualAccountName: string;
  /** 5-50 chars: a-z A-Z 0-9 _ -. */
  trxId: string;
  /** Required when type = C/R. */
  totalAmount?: Amount;
  virtualAccountTrxType: VATrxType;
  /** ISO8601. Required when type = C/R. */
  expiredDate?: string;
  additionalInfo: {
    channel: VAChannel;
  };
}

export interface VAInquiryParams {
  trxId: string;
  additionalInfo: {
    contractId: string;
  };
}

export interface VAStatusParams {
  virtualAccountNo: string;
  trxId: string;
  additionalInfo: {
    contractId: string;
    channel: VAChannel;
  };
}

export interface VADeleteParams {
  trxId: string;
  virtualAccountNo: string;
  additionalInfo: {
    channel: VAChannel;
    contractId: string;
  };
}

// ── QRIS ───────────────────────────────────────────────────────────────────

export interface QrisGenerateParams {
  /** 5-50 chars: a-z A-Z 0-9 _ -. */
  partnerReferenceNo: string;
  amount: Amount;
  terminalId?: string;
  subMerchantId?: string;
  /** ISO8601. Required when isStatic = false. */
  validityPeriod?: string;
  additionalInfo: {
    isStatic: boolean;
  };
}

export interface QrisQueryParams {
  originalPartnerReferenceNo: string;
  serviceCode: string;
  additionalInfo: {
    contractId: string;
  };
}

export interface QrisCancelParams {
  originalPartnerReferenceNo: string;
  reason: string;
  additionalInfo: {
    contractId: string;
  };
}

// ── Generic API envelope ───────────────────────────────────────────────────

export interface ApiResponse {
  responseCode: string;
  responseMessage: string;
  [key: string]: unknown;
}
