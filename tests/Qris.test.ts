import { BinderPay } from '../src';
import { BASE_URLS } from '../src/types';
import { CONTRACT_ID, makePrivateKeyPem, mockFetch } from './helpers';

describe('Qris', () => {
  const privateKey = makePrivateKeyPem();

  function makeClient(canned: unknown, status = 200) {
    const { fetchFn, calls } = mockFetch(canned, status);
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: 'QRIS',
      fetchFn,
    });
    return { client, calls };
  }

  const generateParams = {
    partnerReferenceNo: 'INV-000000023212',
    amount: { value: '45000.00', currency: 'IDR' },
    validityPeriod: '2024-01-11T17:00:00+07:00',
    additionalInfo: { isStatic: false },
  };

  it('generate posts to /v1.0/qr/qr-mpm-generate', async () => {
    const canned = { responseCode: '2004700', responseMessage: 'Successful' };
    const { client, calls } = makeClient(canned);

    const res = await client.qris.generate(generateParams);

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/qr/qr-mpm-generate`);
    expect(calls[0].init.method).toBe('POST');
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toEqual({
      partnerReferenceNo: 'INV-000000023212',
      amount: { value: '45000.00', currency: 'IDR' },
      validityPeriod: '2024-01-11T17:00:00+07:00',
      additionalInfo: { isStatic: false },
    });
  });

  it('generate rejects validityPeriod missing when dynamic', async () => {
    const { client } = makeClient({});
    const { validityPeriod, ...rest } = generateParams;
    await expect(client.qris.generate({ ...rest })).rejects.toThrow('validityPeriod');
  });

  it('generate rejects non-boolean isStatic', async () => {
    const { client } = makeClient({});
    await expect(
      client.qris.generate({
        ...generateParams,
        additionalInfo: { isStatic: 'yes' as unknown as boolean },
      }),
    ).rejects.toThrow('isStatic');
  });

  it('query posts to /v1.0/qr/qr-mpm-query', async () => {
    const canned = { responseCode: '2005100', responseMessage: 'Successful' };
    const { client, calls } = makeClient(canned);

    const res = await client.qris.query({
      originalPartnerReferenceNo: 'INV-000000023212',
      serviceCode: '47',
      additionalInfo: { contractId: CONTRACT_ID },
    });

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/qr/qr-mpm-query`);
  });

  it('cancel posts to /v1.0/qr/qr-mpm-cancel', async () => {
    const canned = { responseCode: '2007700', responseMessage: 'Successful' };
    const { client, calls } = makeClient(canned);

    const res = await client.qris.cancel({
      originalPartnerReferenceNo: 'INV-000000023212',
      reason: 'cancel order',
      additionalInfo: { contractId: CONTRACT_ID },
    });

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/qr/qr-mpm-cancel`);
  });
});
