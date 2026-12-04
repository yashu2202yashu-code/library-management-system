export const IST_TIMEZONE = 'Asia/Kolkata';
export const BORROW_DURATION_DAYS = 15;
export const FINE_PER_DAY_RS = 1;
export const MAX_ACTIVE_BORROWS = 3;

/**
 * Returns today's date string (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Adds `days` calendar days to a YYYY-MM-DD date string.
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes signed calendar day difference (a - b) for YYYY-MM-DD strings.
 */
export function diffDays(aDateStr: string, bDateStr: string): number {
  const [ay, am, ad] = aDateStr.split('-').map(Number);
  const [by, bm, bd] = bDateStr.split('-').map(Number);
  const aUtc = Date.UTC(ay, am - 1, ad);
  const bUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((aUtc - bUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Calculates overdue fine in Rs (Rs 1/day after due date; 0 on or before due date).
 */
export function calcFine(dueDateStr: string, currentDateStr: string = todayIST()): number {
  const overdueDays = diffDays(currentDateStr, dueDateStr);
  return Math.max(0, overdueDays) * FINE_PER_DAY_RS;
}

/**
 * Calculates new due date on renewal.
 * Renewal applies for the next 15 days from today only (remaining days are NOT added).
 */
export function calcRenewalDueDate(currentDateStr: string = todayIST()): string {
  return addDays(currentDateStr, BORROW_DURATION_DAYS);
}

/**
 * Formats YYYY-MM-DD as a clean readable Indian date (e.g. 03 Dec 2026).
 */
export function formatDateIST(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}
