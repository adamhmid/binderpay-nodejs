import * as crypto from 'crypto';
import { SignatureError } from './errors';

/**
 * Generate ISO8601 timestamp with +07:00 offset (SNAP format).
 *
 * @example "2024-07-16T12:11:14+07:00"
 */
export function generateTimestamp(date: Date = new Date()): string {
  const withOffset = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const iso = withOffset.toISOString().replace(/\.\d{3}Z$/, '');
  return `${iso}+07:00`;
}

/**
 * Hash a JSON body to the SNAP "lowercase hex sha256" format.
 * The body string must already be minified JSON (no whitespace, unescaped slashes).
 */
export function hashBody(body: string): string {
  return crypto.createHash('sha256').update(body, 'utf8').digest('hex');
}

/**
 * Build the SNAP string-to-sign:
 * `httpMethod:endpointUrl:lowercase(hex(sha256(body))):timestamp`
 */
export function buildStringToSign(
  method: string,
  endpointUrl: string,
  minifiedBody: string,
  timestamp: string,
): string {
  return [method.toUpperCase(), endpointUrl, hashBody(minifiedBody), timestamp].join(':');
}

/**
 * Sign a string with an RSA private key (SHA256withRSA) and return
 * the Base64-encoded signature.
 *
 * @param privateKey PEM-encoded RSA private key (string or Buffer)
 */
export function signStringToSign(stringToSign: string, privateKey: string | Buffer): string {
  try {
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(stringToSign, 'utf8');
    return signer.sign(privateKey, 'base64');
  } catch (err) {
    throw new SignatureError(
      `Failed to sign string-to-sign: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * Verify a Base64 RSA-SHA256 signature against a string using a public key.
 * Returns true when the signature is valid.
 */
export function verifyStringToSign(
  stringToSign: string,
  signatureBase64: string,
  publicKey: string | Buffer,
): boolean {
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(stringToSign, 'utf8');
    return verifier.verify(publicKey, Buffer.from(signatureBase64, 'base64'));
  } catch {
    return false;
  }
}
