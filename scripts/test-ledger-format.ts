/**
 * Unit tests of the ledger page's number helpers (src/components/ledger/format.ts) — no database, no browser.
 * Run: npx tsx scripts/test-ledger-format.ts
 *
 * Amounts are typed or pasted from SAP with thousands separators; rates may be typed with a decimal comma (ru / uz habit).
 */
import { formatAmount, formatShare, localeOf, parseNumber } from '../src/components/ledger/format';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`[PASS] ${msg}`);
    passed++;
  } else {
    console.error(`[FAIL] ${msg}`);
    failed++;
  }
}

function main() {
  console.log('=== PRICE & DISCOUNT LEDGER: NUMBER HELPERS ===');

  // ---- amounts (as the old page parsed them) ----
  assert(parseNumber('7,650,000') === 7650000, 'thousands commas are ignored (SAP copy)');
  assert(parseNumber('7 650 000') === 7650000, 'spaces are ignored');
  assert(parseNumber('7 650 000') === 7650000 && parseNumber('7 650 000') === 7650000, 'no-break spaces of ru-RU / uz-UZ formatting are ignored');
  assert(parseNumber('12,500') === 12500, 'one comma with three digits is a thousands separator');
  assert(isNaN(parseNumber('')) && isNaN(parseNumber(null)) && isNaN(parseNumber('abc')), 'empty or text is not a number');
  assert(parseNumber('1500.5') === 1500.5, 'a decimal point is kept');

  // ---- rates: a decimal comma only where asked ----
  assert(parseNumber('2,5', true) === 2.5 && parseNumber('0,25', true) === 0.25, 'rates: «2,5» → 2.5, «0,25» → 0.25');
  assert(parseNumber('12,500', true) === 12500, 'rates: three digits after the comma stay a thousands separator');
  assert(parseNumber('2,5') === 25, 'amounts: the comma is still a thousands separator (unchanged rule)');
  assert(parseNumber('1,000,50', true) === 100050, 'two commas are never a decimal comma');

  // ---- formatting ----
  assert(formatAmount(1234567.4, 'en-US') === '1,234,567', 'amount in en-US: thousands commas, rounded');
  assert(formatAmount(1234567.6, 'ru-RU').replace(/\D/g, '') === '1234568', 'amount in ru-RU: rounded, digits intact');
  assert(formatAmount(NaN, 'en-US') === '—' && formatShare(NaN) === '—', 'no number → «—»');
  assert(formatShare(0.0144) === '1.44%' && formatShare(-0.0004) === '-0.04%', 'share as a percentage with two decimals');
  assert(localeOf('ru') === 'ru-RU' && localeOf('uz') === 'uz-UZ' && localeOf('en') === 'en-US', 'locale follows the app language');

  console.log(`\n=== ${passed} passed, ${failed} failed ===`);
  if (failed) process.exit(1);
}

main();
