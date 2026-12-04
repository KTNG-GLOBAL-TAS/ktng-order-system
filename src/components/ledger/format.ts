/**
 * Price & discount ledger — small helpers of the page (numbers, dates). The rules themselves are src/lib/ledger/calc.ts.
 */
import type { Language } from '@/i18n/types';

export const localeOf = (language: Language): string => (language === 'uz' ? 'uz-UZ' : language === 'en' ? 'en-US' : 'ru-RU');

/** A whole number with the locale's thousands separator; «—» when there is no number. */
export const formatAmount = (v: number, locale: string): string => (isFinite(v) ? Math.round(v).toLocaleString(locale) : '—');

/** A share as a percentage with two decimals (0.0144 → «1.44%»); «—» when there is none. */
export const formatShare = (v: number): string => (isFinite(v) ? (v * 100).toFixed(2) + '%' : '—');

/**
 * A number typed by a person: spaces and thousands commas are ignored («7,650,000», «7 650 000»).
 * With `decimal`, one comma followed by one or two digits is a decimal comma («2,5» → 2.5, «0,25» → 0.25) — for rates and percentages.
 */
export function parseNumber(value: unknown, decimal = false): number {
  if (value === '' || value == null) return NaN;
  let s = String(value).trim();
  if (decimal && !s.includes('.') && /^[^,]*,\d{1,2}$/.test(s.replace(/[\s  ]/g, ''))) {
    s = s.replace(',', '.');
  }
  const x = Number(s.replace(/[,\s  ]/g, ''));
  return isFinite(x) ? x : NaN;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Today as YYYY-MM-DD on the person's computer (the ledger's dates are calendar days). */
export const todayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const nowIso = (): string => new Date().toISOString();

export const sumOf = <T,>(rows: T[], pick: (row: T) => number): number =>
  rows.reduce((s, x) => s + (isFinite(pick(x)) ? pick(x) : 0), 0);
