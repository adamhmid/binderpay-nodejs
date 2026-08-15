import { BinderPay } from '../src';
import { ValidationError } from '../src/errors';
import { BASE_URLS } from '../src/types';
import { CONTRACT_ID, makePrivateKeyPem, mockFetch, VA_CHANNEL } from './helpers';

describe('VirtualAccount', () => {
  const privateKey = makePrivateKeyPem();

  function makeClient(canned: unknown, status = 200) {
    const { fetchFn, calls } = mockFetch(canned, status);
    const client = new BinderPay({
      partnerId: '170041',
      privateKey,
      channelId: VA_CHANNEL,
      fetchFn,
    });
    return { client, calls };
  }

  const createParams = {
    virtualAccountName: 'Chus Pandi',
    trxId: 'INV-000000023212',
    totalAmount: { value: '25000.00', currency: 'IDR' },
    virtualAccountTrxType: 'C' as const,
    expiredDate: '2023-09-05T19:30:14+07:00',
    additionalInfo: { channel: VA_CHANNEL },
  };

  it('create posts to /v1.0/transfer-va/create-va with SNAP body', async () => {
    const canned = { responseCode: '2002700', responseMessage: 'Success' };
    const { client, calls } = makeClient(canned);

    const res = await client.virtualAccount.create(createParams);

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/transfer-va/create-va`);
    expect(calls[0].init.method).toBe('POST');
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toEqual({
      virtualAccountName: 'Chus Pandi',
      trxId: 'INV-000000023212',
      totalAmount: { value: '25000.00', currency: 'IDR' },
      virtualAccountTrxType: 'C',
      expiredDate: '2023-09-05T19:30:14+07:00',
      additionalInfo: { channel: VA_CHANNEL },
    });
  });

  it('create rejects invalid trxId', async () => {
    const { client } = makeClient({});
    await expect(
      client.virtualAccount.create({ ...createParams, trxId: 'ab' }),
    ).rejects.toThrow(ValidationError);
  });

  it('create rejects missing totalAmount for type C', async () => {
    const { client } = makeClient({});
    const { totalAmount, ...rest } = createParams;
    await expect(client.virtualAccount.create({ ...rest })).rejects.toThrow(ValidationError);
  });

  it('create rejects unsupported channel', async () => {
    const { client } = makeClient({});
    await expect(
      client.virtualAccount.create({
        ...createParams,
        additionalInfo: { channel: 'BANK-X' as never },
      }),
    ).rejects.toThrow('channel');
  });

  it('inquiry posts to /v1.0/transfer-va/inquiry-va', async () => {
    const canned = { responseCode: '2003000', responseMessage: 'Success' };
    const { client, calls } = makeClient(canned);

    const res = await client.virtualAccount.inquiry({
      trxId: 'INV-000000023212',
      additionalInfo: { contractId: CONTRACT_ID },
    });

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/transfer-va/inquiry-va`);
    expect(calls[0].init.method).toBe('POST');
  });

  it('inquiry rejects missing contractId', async () => {
    const { client } = makeClient({});
    await expect(
      client.virtualAccount.inquiry({
        trxId: 'INV-000000023212',
        additionalInfo: { contractId: '' },
      }),
    ).rejects.toThrow('contractId');
  });

  it('status posts to /v1.0/transfer-va/status', async () => {
    const canned = { responseCode: '2002600', responseMessage: 'Successful' };
    const { client, calls } = makeClient(canned);

    const res = await client.virtualAccount.status({
      virtualAccountNo: '2269141693898987',
      trxId: 'INV-000000023212',
      additionalInfo: { contractId: CONTRACT_ID, channel: VA_CHANNEL },
    });

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/transfer-va/status`);
  });

  it('delete sends DELETE to /v1.0/transfer-va/delete-va', async () => {
    const canned = { responseCode: '2003100', responseMessage: 'Success' };
    const { client, calls } = makeClient(canned);

    const res = await client.virtualAccount.delete({
      trxId: 'INV-000000023212',
      virtualAccountNo: '2269141693898987',
      additionalInfo: { channel: VA_CHANNEL, contractId: CONTRACT_ID },
    });

    expect(res).toEqual(canned);
    expect(calls[0].url).toBe(`${BASE_URLS.sandbox}/v1.0/transfer-va/delete-va`);
    expect(calls[0].init.method).toBe('DELETE');
  });

  it('propagates API error with responseCode', async () => {
    const { client } = makeClient(
      { responseCode: '4002701', responseMessage: 'Invalid field format virtualAccountName' },
      400,
    );
    await expect(client.virtualAccount.create(createParams)).rejects.toMatchObject({
      name: 'BinderPayError',
      status: 400,
      responseCode: '4002701',
    });
  });
});
