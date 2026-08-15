import * as fs from 'fs';
import * as path from 'path';
import {
  parseCallback,
  successResponse,
  verifyCallbackSignature,
  verifyCallbackSignatureForPath,
} from '../src/Webhook';
import { ValidationError } from '../src/errors';

function loadCallbackFixture(type: 'va' | 'qris') {
  const fixturePath = path.join(__dirname, 'fixtures', `${type}.json`);
  const pubKeyPath = path.join(__dirname, 'fixtures', 'test_public_key.pem');
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  fixture.publicKey = fs.readFileSync(pubKeyPath, 'utf8');
  return fixture;
}

const VA_CALLBACK_BODY = {
  partnerServiceId: '22691',
  customerNo: '41693898987',
  virtualAccountNo: '2269141693898987',
  virtualAccountName: 'Chus Pandi',
  trxId: 'INV-000000023220',
  paymentRequestId: '45539',
  paidAmount: { value: '10000.00', currency: 'IDR' },
  trxDateTime: '2024-01-11T08:57:55+07:00',
  additionalInfo: { channel: 'BSI', contractId: 'ci302a21c9-bb4b-40c5-880d-e99691ed0af9' },
};

const QRIS_CALLBACK_BODY = {
  originalReferenceNo: '45584',
  originalPartnerReferenceNo: 'INV-000000023212',
  latestTransactionStatus: '00',
  amount: { value: '45000', currency: 'IDR' },
  additionalInfo: {
    channel: 'QRIS',
    contractId: 'ci302a21c9-bb4b-40c5-880d-e99691ed0af9',
    brandName: 'DANA',
    rrn: '027364710019',
  },
};

describe('Webhook', () => {
  it('verifies the committed VA callback fixture using the automatic callback helper', () => {
    const fixture = loadCallbackFixture('va');
    const headers: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(fixture.headers as Record<string, string>)) {
      headers[k] = [v];
    }
    const now = new Date(fixture.timestamp);

    expect(
      verifyCallbackSignature(
        headers,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(true);
  });

  it('verifies the committed QRIS callback fixture using the automatic callback helper', () => {
    const fixture = loadCallbackFixture('qris');
    const now = new Date(fixture.timestamp);

    expect(
      verifyCallbackSignature(
        fixture.headers,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(true);
  });

  it('throws when headers are missing', () => {
    expect(() =>
      verifyCallbackSignature({}, JSON.stringify(VA_CALLBACK_BODY), 'public-key'),
    ).toThrow(ValidationError);
  });

  it('rejects a callback when the raw body changes', () => {
    const fixture = loadCallbackFixture('va');
    const tamperedBody = fixture.rawBody.replace('INV-000000023220', 'INV-000000023221');
    const now = new Date(fixture.timestamp);

    expect(
      verifyCallbackSignature(
        fixture.headers,
        tamperedBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(false);
  });

  it('rejects a callback when the merchant route replaces the signed path', () => {
    const fixture = loadCallbackFixture('va');
    const now = new Date(fixture.timestamp);

    expect(
      verifyCallbackSignatureForPath(
        fixture.headers,
        fixture.rawBody,
        '/api/binderpay/callback',
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(false);
  });

  it('rejects a callback when method, timestamp, signature, or public key changes', () => {
    const fixture = loadCallbackFixture('qris');
    const now = new Date('2024-01-11T16:36:57+07:00');

    expect(
      verifyCallbackSignature(
        fixture.headers,
        fixture.rawBody,
        fixture.publicKey,
        'GET',
        now,
      ),
    ).toBe(false);

    const changedTimestamp = { ...fixture.headers, 'x-timestamp': '2024-01-11T16:36:58+07:00' };
    expect(
      verifyCallbackSignature(
        changedTimestamp,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(false);

    const invalidBase64 = { ...fixture.headers, 'x-signature': 'not-valid-base64' };
    expect(
      verifyCallbackSignature(
        invalidBase64,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(false);

    expect(() =>
      verifyCallbackSignature(
        fixture.headers,
        fixture.rawBody,
        'not-a-public-key',
        fixture.method,
        now,
      ),
    ).toThrow(ValidationError);

    expect(() =>
      verifyCallbackSignature(
        fixture.headers,
        fixture.rawBody,
        '',
        fixture.method,
        now,
      ),
    ).toThrow(ValidationError);
  });

  it('accepts a callback timestamp within the five-minute window', () => {
    const fixture = loadCallbackFixture('va');
    const now = new Date('2024-01-11T08:57:55+07:00');

    expect(
      verifyCallbackSignature(
        fixture.headers,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toBe(true);
  });

  it('rejects stale, future, and malformed callback timestamps', () => {
    const fixture = loadCallbackFixture('va');
    const now = new Date('2024-01-11T08:57:55+07:00');

    for (const timestamp of ['2024-01-11T08:52:54+07:00', '2024-01-11T09:02:56+07:00']) {
      const headers = { ...fixture.headers, 'x-timestamp': timestamp };
      expect(() =>
        verifyCallbackSignature(
          headers,
          fixture.rawBody,
          fixture.publicKey,
          fixture.method,
          now,
        ),
      ).toThrow(ValidationError);
    }

    const malformed = { ...fixture.headers, 'x-timestamp': 'not-a-timestamp' };
    expect(() =>
      verifyCallbackSignature(
        malformed,
        fixture.rawBody,
        fixture.publicKey,
        fixture.method,
        now,
      ),
    ).toThrow(ValidationError);
  });

  it('parseCallback auto-detects VA and QRIS payloads', () => {
    const parsedVa = parseCallback(VA_CALLBACK_BODY);
    expect(parsedVa.type).toBe('va');
    expect(parsedVa.trxId).toBe('INV-000000023220');

    const parsedQris = parseCallback(QRIS_CALLBACK_BODY);
    expect(parsedQris.type).toBe('qris');
    expect(parsedQris.latestTransactionStatus).toBe('00');
  });

  it('parseCallback rejects payloads that are neither VA nor QRIS', () => {
    expect(() => parseCallback({ foo: 'bar' })).toThrow(ValidationError);
    expect(() => parseCallback(null)).toThrow(ValidationError);

    const { trxId, ...withoutTrxId } = VA_CALLBACK_BODY;
    expect(() => parseCallback(withoutTrxId)).toThrow(ValidationError);
  });

  it('parseCallback reports the detected type in missing-field errors', () => {
    const { paidAmount, ...rest } = VA_CALLBACK_BODY;
    expect(() => parseCallback(rest)).toThrow(ValidationError);
    try {
      parseCallback(rest);
    } catch (e: any) {
      expect(e.message).toContain('va callback missing required field: paidAmount');
    }
  });

  it('success responses match SNAP codes', () => {
    expect(successResponse('va')).toEqual({ responseCode: '2002500', responseMessage: 'Successful' });
    expect(successResponse('qris')).toEqual({ responseCode: '2005200', responseMessage: 'Successful' });
  });

  it('successResponse rejects an unknown callback type', () => {
    expect(() => successResponse('paylater')).toThrow(ValidationError);
  });
});
