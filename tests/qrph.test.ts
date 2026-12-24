import { describe, expect, it } from 'vitest';
import { PROVIDERS, providerByBankCode } from '../src/lib/providers';
import { crc16, parseQrPh } from '../src/lib/qrph';
import { expiryState } from '../src/lib/expiry';

const field = (tag: string, value: string) =>
  tag + String(value.length).padStart(2, '0') + value;

const latin1 = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

function build(parts: { method?: string; bank?: string; network?: string; amount?: string; name?: string; country?: string }, encode = latin1) {
  const { method = '11', bank = 'GXCHPHM2XXX', network = 'com.p2pqrpay', amount, name = 'JU** D.', country = 'PH' } = parts;
  const body = encode(
    field('00', '01') +
      field('01', method) +
      field(network === 'com.p2pqrpay' ? '27' : '28', field('00', network) + field('01', bank)) +
      field('52', '6016') +
      field('53', '608') +
      (amount ? field('54', amount) : '') +
      field('58', country) +
      field('59', name) +
      field('60', 'Manila') +
      '6304',
  );
  return Uint8Array.from([...body, ...latin1(crc16(body))]);
}

describe('crc16', () => {
  it('matches the published check value', () => {
    expect(crc16(latin1('123456789'))).toBe('29B1');
  });
});

describe('parseQrPh', () => {
  it('reads a reusable personal QR', () => {
    expect(parseQrPh(build({}))).toEqual({
      oneTime: false,
      amount: undefined,
      name: 'JU** D.',
      bankCode: 'GXCHPHM2',
      kind: 'person',
    });
  });

  it('reads a one-time merchant QR with an amount', () => {
    const info = parseQrPh(build({ method: '12', network: 'ph.ppmi.p2m', bank: 'BNORPHMMXXX', amount: '250.00' }));
    expect(info).toMatchObject({ oneTime: true, amount: '250.00', bankCode: 'BNORPHMM', kind: 'merchant' });
  });

  it('reads names with ñ in either encoding', () => {
    const utf8 = (t: string) => new TextEncoder().encode(t);
    expect(parseQrPh(build({ name: 'ANA PEÑA' }, latin1))?.name).toBe('ANA PEÑA');
    expect(parseQrPh(build({ name: 'ANA PEÑA' }, utf8))?.name).toBe('ANA PEÑA');
  });

  it('rejects damaged, foreign and non-payment QRs', () => {
    const damaged = build({});
    damaged[60] ^= 1;
    expect(parseQrPh(damaged)).toBeNull();
    expect(parseQrPh(build({ country: 'SG' }))).toBeNull();
    expect(parseQrPh(latin1('https://example.com'))).toBeNull();
    expect(parseQrPh(new Uint8Array())).toBeNull();
  });
});

describe('providers', () => {
  it('finds a provider by bank code', () => {
    expect(providerByBankCode('LAUIPHM2')?.id).toBe('maribank');
    expect(providerByBankCode('ZZZZPHM2')).toBeUndefined();
    expect(providerByBankCode(undefined)).toBeUndefined();
  });

  it('has unique ids and bank codes', () => {
    const ids = PROVIDERS.map((p) => p.id);
    const codes = PROVIDERS.flatMap((p) => p.bankCodes);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^[A-Z]{6}[A-Z0-9]{2}$/.test(c))).toBe(true);
  });
});

describe('expiryState', () => {
  const today = new Date(2026, 11, 24, 23, 30);
  it.each([
    ['', 'none', undefined],
    ['2026-12-23', 'expired', 'Expired'],
    ['2026-12-24', 'soon', 'Expires today'],
    ['2026-12-25', 'soon', 'Expires tomorrow'],
    ['2026-12-31', 'soon', 'Expires in 7 days'],
    ['2027-01-01', 'ok', undefined],
  ])('%s is %s', (date, level, text) => {
    const state = expiryState(date, today);
    expect(state.level).toBe(level);
    if (text) expect(state).toHaveProperty('text', text);
  });
});
