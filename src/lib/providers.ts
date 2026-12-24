/**
 * Common Philippine banks and e-wallets, and what each says about whether its
 * receive-money QR expires. Update CHECKED_ON whenever the notes are rechecked.
 */
export const CHECKED_ON = '24 December 2026';

/**
 * never:       the provider states that its receive QR does not expire
 * unknown:     no expiry period turned up in a search of the provider's public pages
 * unavailable: the provider says receiving by QR is not available
 */
export type ExpiryRule = 'never' | 'unknown' | 'unavailable';

export interface Provider {
  id: string;
  name: string;
  group: 'E-wallets' | 'Banks' | 'Digital banks';
  /** Short text for the coloured tile. */
  mark: string;
  color: string;
  /** Text colour on top of `color`. */
  on: string;
  /** First eight characters of the BICs this provider's QRs carry. */
  bankCodes: string[];
  rule: ExpiryRule;
  note: string;
  source?: string;
}

export const PROVIDERS: Provider[] = [
  {
    id: 'gcash', name: 'GCash', group: 'E-wallets', mark: 'G', color: '#0B57E3', on: '#fff',
    bankCodes: ['GXCHPHM2'], rule: 'unknown',
    note: 'GCash says you can save your personal QR to use later.',
    source: 'https://help.gcash.com/hc/en-us/articles/30379236648601',
  },
  {
    id: 'maya', name: 'Maya', group: 'E-wallets', mark: 'maya', color: '#101513', on: '#75EEA5',
    bankCodes: ['PAPHPHM1', 'MYDBPHM2', 'MYYAPHM2'], rule: 'unknown',
    note: 'Personal QRs are not covered. One-time QRs from Maya merchants last 1 hour.',
    source: 'https://developers.maya.ph/reference/generate-a-maya-qrph',
  },
  {
    id: 'shopeepay', name: 'ShopeePay', group: 'E-wallets', mark: 'S', color: '#C93A1C', on: '#fff',
    bankCodes: ['SHPHPHM2'], rule: 'unknown',
    note: 'ShopeePay supports the QR Ph standard.',
    source: 'https://help.shopee.ph/portal/4/article/169836',
  },
  {
    id: 'grabpay', name: 'GrabPay', group: 'E-wallets', mark: 'Grab', color: '#00793A', on: '#fff',
    bankCodes: ['GHPESGSG'], rule: 'unknown',
    note: 'This is for receive QRs. The code you show a store to pay lasts 45 seconds.',
    source: 'https://www.grab.com/ph/terms-policies/payment-rewards/',
  },
  {
    id: 'coins', name: 'Coins.ph', group: 'E-wallets', mark: 'C', color: '#2150D8', on: '#fff',
    bankCodes: ['DCPHPHM1'], rule: 'unavailable',
    note: 'Coins.ph said in October 2026 that receiving by InstaPay and QR Ph is temporarily unavailable.',
    source: 'https://support.coins.ph/hc/en-us/articles/115000164002-How-to-Cash-In',
  },
  {
    id: 'bdo', name: 'BDO', group: 'Banks', mark: 'BDO', color: '#0B2F7D', on: '#fff',
    bankCodes: ['BNORPHMM'], rule: 'never',
    note: 'BDO says QRs made with Request via QR can be used many times and will not expire.',
    source: 'https://www.bdo.com.ph/jp/node/63746',
  },
  {
    id: 'bpi', name: 'BPI', group: 'Banks', mark: 'BPI', color: '#A5141A', on: '#fff',
    bankCodes: ['BOPIPHMM'], rule: 'unknown',
    note: 'BPI has a help article on QR expiration, but its answer could not be checked for this list. Make a new QR if your account number changes or payers get “Invalid QR”.',
    source: 'https://help.bpi.com.ph/s/article/How-to-create-and-customize-your-QR-Code',
  },
  {
    id: 'metrobank', name: 'Metrobank', group: 'Banks', mark: 'MB', color: '#123F8C', on: '#fff',
    bankCodes: ['MBTCPHMM'], rule: 'unknown',
    note: 'You can download the QR. Active peso deposit accounts only.',
    source: 'https://www.metrobank.com.ph/help/digital-banking/metrobank-app/funds-transfer-metrobank-app',
  },
  {
    id: 'landbank', name: 'Landbank', group: 'Banks', mark: 'LBP', color: '#0A6B35', on: '#fff',
    bankCodes: ['TLBPPHMM'], rule: 'unknown',
    note: '',
    source: 'https://www.landbank.com/frequently-asked-questions',
  },
  {
    id: 'unionbank', name: 'UnionBank', group: 'Banks', mark: 'UB', color: '#F58220', on: '#2B1400',
    bankCodes: ['UBPHPHMM'], rule: 'unknown',
    note: 'Its terms let you make an InstaPay QR to receive money.',
    source: 'https://www.unionbankph.com/unionbankonline/terms-and-conditions',
  },
  {
    id: 'pnb', name: 'PNB', group: 'Banks', mark: 'PNB', color: '#10357F', on: '#fff',
    bankCodes: ['PNBMPHMM'], rule: 'unknown',
    note: 'Its terms say the QR can be saved for future use.',
    source: 'https://www.pnb.com.ph/index.php/pnb-digital-banking-service-terms-and-conditions?tpl=app',
  },
  {
    id: 'rcbc', name: 'RCBC', group: 'Banks', mark: 'RCBC', color: '#0B66A8', on: '#fff',
    bankCodes: ['RCBCPHMM'], rule: 'unknown',
    note: 'This is for receive QRs. Cash withdrawal QRs last 30 minutes in RCBC Pulz.',
    source: 'https://www.rcbc.com/rcbc-pulz-faqs',
  },
  {
    id: 'securitybank', name: 'Security Bank', group: 'Banks', mark: 'SB', color: '#0A5C99', on: '#fff',
    bankCodes: ['SETCPHMM'], rule: 'unavailable',
    note: 'Its QR Ph page says person-to-person QRs are not supported yet. Check your app, as this may have changed.',
    source: 'https://www.securitybank.com/pay-via-qr-ph/',
  },
  {
    id: 'chinabank', name: 'China Bank', group: 'Banks', mark: 'CBC', color: '#B0121F', on: '#fff',
    bankCodes: ['CHBKPHMM'], rule: 'unknown',
    note: 'If you set an amount, the sender cannot change it.',
    source: 'https://www.chinabank.ph/mycbc-faqs',
  },
  {
    id: 'eastwest', name: 'EastWest', group: 'Banks', mark: 'EW', color: '#5B2A86', on: '#fff',
    bankCodes: ['EWBCPHMM'], rule: 'unknown',
    note: 'It tells senders to check that a QR is still valid, so some may stop working.',
    source: 'https://www.eastwestbanker.com/easyway/qr-instapay',
  },
  {
    id: 'psbank', name: 'PSBank', group: 'Banks', mark: 'PSB', color: '#1B4E9B', on: '#fff',
    bankCodes: ['PHSBPHMM'], rule: 'unknown',
    note: '',
  },
  {
    id: 'aub', name: 'AUB', group: 'Banks', mark: 'AUB', color: '#A8161B', on: '#fff',
    bankCodes: ['AUBKPHMM'], rule: 'unknown',
    note: 'You can receive by QR Ph.',
    source: 'https://www.aub.com.ph/qrph',
  },
  {
    id: 'gotyme', name: 'GoTyme', group: 'Digital banks', mark: 'Go', color: '#00757F', on: '#fff',
    bankCodes: ['GOTYPHM2'], rule: 'unknown',
    note: 'This is for your own QR. Payment requests, a separate feature, can expire.',
    source: 'https://www.gotyme.com.ph/move-money',
  },
  {
    id: 'maribank', name: 'MariBank', group: 'Digital banks', mark: 'Mari', color: '#C4400F', on: '#fff',
    bankCodes: ['LAUIPHM2'], rule: 'unknown',
    note: 'Formerly SeaBank.',
  },
  {
    id: 'cimb', name: 'CIMB', group: 'Digital banks', mark: 'CIMB', color: '#9E1B22', on: '#fff',
    bankCodes: ['CIPHPHMM'], rule: 'never',
    note: 'CIMB says QRs made in its app have no expiration and can be reused.',
    source: 'https://www.cimbbank.com.ph/en/help-and-support/faqs/app-transactions/cimb-pay/peer-to-peer-fund-transfer/is-there-an-expiration-for-my-generated-qr-code.html',
  },
  {
    id: 'tonik', name: 'Tonik', group: 'Digital banks', mark: 'T', color: '#6430C9', on: '#fff',
    bankCodes: ['TDBIPHM2', 'TODGPHM2'], rule: 'unknown',
    note: '',
  },
];

export const OTHER: Provider = {
  id: 'other', name: 'Other', group: 'Banks', mark: 'QR', color: '#3E5149', on: '#fff',
  bankCodes: [], rule: 'unknown', note: '',
};

export const GROUPS = ['E-wallets', 'Banks', 'Digital banks'] as const;

export const RULE_TEXT: Record<ExpiryRule, string> = {
  never: 'Doesn’t expire',
  unknown: 'No expiry found',
  unavailable: 'Receiving unavailable',
};

/** Shown for a provider that has no note of its own. */
export const RULE_DETAIL: Record<ExpiryRule, string> = {
  never: 'It says its receive QR does not expire.',
  unknown: 'No expiry period turned up on its public pages.',
  unavailable: 'It says receiving by QR is not available.',
};

export function getProvider(id: string): Provider {
  return PROVIDERS.find((p) => p.id === id) ?? OTHER;
}

export function providerByBankCode(code?: string): Provider | undefined {
  return code ? PROVIDERS.find((p) => p.bankCodes.includes(code)) : undefined;
}
