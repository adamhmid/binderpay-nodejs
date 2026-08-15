/** Shared test helpers. */

export function makePrivateKeyPem(): string {
  const { generateKeyPairSync } = require('crypto') as typeof import('crypto');
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return privateKey;
}

/**
 * Build a fake `fetch` that captures the last request and returns a canned JSON body.
 */
export function mockFetch(cannedBody: unknown, status = 200) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fn = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return new Response(JSON.stringify(cannedBody), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  return { fetchFn: fn, calls };
}

export const VA_CHANNEL = 'BCA' as const;
export const CONTRACT_ID = 'ci302a21c9-bb4b-40c5-880d-e99691ed0af9';
