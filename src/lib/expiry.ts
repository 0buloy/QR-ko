export type ExpiryState =
  | { level: 'none' }
  | { level: 'ok' | 'soon' | 'expired'; text: string };

const DAY = 86_400_000;

/** Whole days from today to a YYYY-MM-DD date, both taken as local dates. */
function daysUntil(date: string, today: Date): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY,
  );
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function expiryState(expiresOn: string, today = new Date()): ExpiryState {
  if (!expiresOn) return { level: 'none' };
  const days = daysUntil(expiresOn, today);
  if (days < 0) return { level: 'expired', text: 'Expired' };
  if (days === 0) return { level: 'soon', text: 'Expires today' };
  if (days === 1) return { level: 'soon', text: 'Expires tomorrow' };
  if (days <= 7) return { level: 'soon', text: `Expires in ${days} days` };
  const [y, m, d] = expiresOn.split('-').map(Number);
  return { level: 'ok', text: `Expires ${formatDate(new Date(y, m - 1, d))}` };
}
