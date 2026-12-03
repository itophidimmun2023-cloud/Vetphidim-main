import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate } from '../src/utils/formatters.js';
import { adDateToBs, bsDateToAd, getBsMonthDays } from '../src/utils/nepaliDate.js';

test('converts an AD date to BS and back without a day shift', () => {
  assert.equal(adDateToBs('2025-04-14').format('YYYY-MM-DD'), '2082-01-01');
  assert.equal(bsDateToAd('2082-01-01'), '2025-04-14');
});

test('rejects invalid and unsupported BS dates', () => {
  assert.equal(bsDateToAd('2082-02-32'), null);
  assert.equal(bsDateToAd('2091-01-01'), null);
  assert.equal(adDateToBs('not-a-date'), null);
});

test('returns the configured number of days in a BS month', () => {
  assert.equal(getBsMonthDays(2082, 0), 31);
  assert.equal(getBsMonthDays(2080, 8), 29);
  assert.equal(getBsMonthDays(2080, 1), 32);
});

test('formats application dates in Nepali BS digits', () => {
  assert.equal(formatDate('2025-04-14'), '२०८२/०१/०१');
});
