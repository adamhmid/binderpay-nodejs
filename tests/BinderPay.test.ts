import { BinderPay } from '../src';
import { BASE_URLS } from '../src/types';
import { makePrivateKeyPem, mockFetch } from './helpers';

describe('BinderPay', () => {
  const privateKey = makePrivateKeyPem();

  it('defaults to sandbox base URL', () => {
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: 'BCA',
    });
    expect(client.baseUrl).toBe(BASE_URLS.sandbox);
  });

  it('uses production base URL when isProduction is true', () => {
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: 'BCA',
      isProduction: true,
    });
    expect(client.baseUrl).toBe(BASE_URLS.production);
  });

  it('honors custom baseUrl override', () => {
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: 'BCA',
      baseUrl: 'https://proxy.example.com',
    });
    expect(client.baseUrl).toBe('https://proxy.example.com');
  });

  it('throws when required config is missing', () => {
    expect(
      () => new BinderPay({ partnerId: '', privateKey, channelId: 'BCA' }),
    ).toThrow('partnerId is required');
    expect(
      () => new BinderPay({ partnerId: '170041', privateKey: '', channelId: 'BCA' }),
    ).toThrow('privateKey is required');
    expect(
      () => new BinderPay({ partnerId: '170041', privateKey, channelId: '' }),
    ).toThrow('channelId is required');
  });

  it('exposes virtualAccount and qris clients', () => {
    const client = new BinderPay({ partnerId: '170041', privateKey, channelId: 'BCA' });
    expect(client.virtualAccount).toBeDefined();
    expect(client.qris).toBeDefined();
  });

  it('sends SNAP headers and signature on requests', async () => {
    const { fetchFn, calls } = mockFetch({ responseCode: '2002700', responseMessage: 'Success' });
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: 'BCA',
      fetchFn,
    });

    await client.virtualAccount.create({
      virtualAccountName: 'Chus Pandi',
      trxId: 'INV-000000023212',
      totalAmount: { value: '25000.00', currency: 'IDR' },
      virtualAccountTrxType: 'C',
      expiredDate: '2023-09-05T19:30:14+07:00',
      additionalInfo: { channel: 'BCA' },
    });

    expect(calls).toHaveLength(1);
    const { url, init } = calls[0];
    expect(url).toBe(`${BASE_URLS.sandbox}/v1.0/transfer-va/create-va`);
    const headers = init.headers as Record<string, string>;
    expect(headers['X-PARTNER-ID']).toBe('170041');
    expect(headers['CHANNEL-ID']).toBe('BCA');
    expect(headers['X-TIMESTAMP']).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
    expect(headers['X-EXTERNAL-ID']).toBe('create-INV-000000023212');
    expect(headers['X-SIGNATURE']).toBeTruthy();
    expect(JSON.parse(String(init.body))).toEqual({
      virtualAccountName: 'Chus Pandi',
      trxId: 'INV-000000023212',
      totalAmount: { value: '25000.00', currency: 'IDR' },
      virtualAccountTrxType: 'C',
      expiredDate: '2023-09-05T19:30:14+07:00',
      additionalInfo: { channel: 'BCA' },
    });
  });

  it('maps fetch failures to TransportError', async () => {
    const fetchFn = jest.fn(async () => {
      throw new Error('socket unavailable');
    }) as unknown as typeof fetch;
    const client = new BinderPay({ partnerId: '170041', privateKey, channelId: 'BCA', fetchFn });

    await expect(client.virtualAccount.inquiry({
      trxId: 'INV-000000023212',
      additionalInfo: { contractId: 'ci302a21c9' },
    })).rejects.toMatchObject({ name: 'TransportError', cause: expect.any(Error) });
  });
});
