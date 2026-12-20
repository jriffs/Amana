/** All money and date formatting goes through here so every screen matches (D5, sample-content date style). */

/** 2 decimals everywhere; pass 4 ONLY for accrued yield (D5). Returns "1,240.50". Add the currency code separately. */
export function formatMoney(value: number | string, decimals: number = 2, opts: { sign?: boolean } = {}): string {
  const n = typeof value === 'string' ? Number(value.replace(/,/g, '')) : value;
  const safe = Number.isFinite(n) ? n : 0;
  const body = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Math.abs(safe));
  const sign = safe < 0 ? '−' : opts.sign && safe > 0 ? '+' : '';
  return sign + body;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(input: Date | string | number, timeZone?: string) {
  const d = input instanceof Date ? input : new Date(input);
  const p = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { day: g('day'), month: MONTHS[Number(g('month')) - 1] ?? '', year: g('year'), hour: g('hour'), minute: g('minute') };
}

/** "5 Dec 2026, 14:20" (local time unless timeZone given). */
export function formatDateTime(input: Date | string | number, timeZone?: string): string {
  const x = parts(input, timeZone);
  return `${x.day} ${x.month} ${x.year}, ${x.hour}:${x.minute}`;
}

/** "5 Dec 2026" */
export function formatDate(input: Date | string | number, timeZone?: string): string {
  const x = parts(input, timeZone);
  return `${x.day} ${x.month} ${x.year}`;
}

/** "CBQ7…X4KD" style. Keeps the first `head` and last `tail` characters. */
export function truncateAddress(address: string, head = 6, tail = 4): string {
  return address.length <= head + tail + 1 ? address : `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/** "Adaeze Okafor" → "AO" */
export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
