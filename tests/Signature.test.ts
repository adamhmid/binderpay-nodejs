import * as crypto from 'crypto';
import {
  buildStringToSign,
  generateTimestamp,
  hashBody,
  signStringToSign,
  verifyStringToSign,
} from '../src/Signature';
import { SignatureError } from '../src/errors';

function makeKeyPair() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return { privateKey, publicKey };
}

describe('Signature', () => {
  it('generateTimestamp produces SNAP ISO8601 with +07:00 offset', () => {
    const ts = generateTimestamp(new Date('2024-07-16T05:11:14.000Z'));
    expect(ts).toBe('2024-07-16T12:11:14+07:00');
  });

  it('hashBody produces lowercase sha256 hex (known vector)', () => {
    expect(hashBody('{}')).toBe(
      '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a',
    );
  });

  it('normalizes lowercase HTTP methods in the string-to-sign', () => {
    expect(buildStringToSign('post', '/v1.0/transfer-va/create-va', '{}', '2024-07-16T12:11:14+07:00')).toBe(
      'POST:/v1.0/transfer-va/create-va:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a:2024-07-16T12:11:14+07:00',
    );
  });

  it('buildStringToSign joins method, path, hash, timestamp with colons', () => {
    const s = buildStringToSign(
      'POST',
      '/v1.0/transfer-va/create-va',
      '{}',
      '2024-07-16T12:11:14+07:00',
    );
    expect(s).toBe(
      'POST:/v1.0/transfer-va/create-va:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a:2024-07-16T12:11:14+07:00',
    );
  });

  it('signs and verifies a roundtrip', () => {
    const { privateKey, publicKey } = makeKeyPair();
    const sig = signStringToSign('POST:/v1.0/qr/qr-mpm-generate:abc:ts', privateKey);
    expect(sig).toBeTruthy();
    expect(verifyStringToSign('POST:/v1.0/qr/qr-mpm-generate:abc:ts', sig, publicKey)).toBe(true);
  });

  it('verify fails on tampered content', () => {
    const { privateKey, publicKey } = makeKeyPair();
    const sig = signStringToSign('POST:/v1.0/qr/qr-mpm-generate:abc:ts', privateKey);
    expect(verifyStringToSign('POST:/v1.0/qr/qr-mpm-generate:abc:ts2', sig, publicKey)).toBe(false);
  });

  it('signStringToSign throws SignatureError on invalid key', () => {
    expect(() => signStringToSign('data', 'not-a-key')).toThrow(SignatureError);
  });
});
