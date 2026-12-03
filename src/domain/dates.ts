/** Calendar dates are plain YYYY-MM-DD strings in the merchant's local day. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** Local timestamp for a day and HH:MM, as ISO. */
export function at(day: string, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = parseDay(day);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d.toISOString();
}

/** Friday is the weekly closing day across the network. */
export function isClosed(day: string): boolean {
  return parseDay(day).getDay() === 5;
}
