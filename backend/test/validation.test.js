import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReading, SLOTS } from '../src/validation.js';

const valid = { date: '2026-12-10', timeSlot: SLOTS[0], value: 100 };
test('accepts a well-formed reading', () => assert.equal(validateReading(valid), null));
test('requires a value', () => assert.equal(validateReading({ ...valid, value: '' }), 'Please enter a glucose value.'));
test('rejects values outside 40–600 and decimals', () => {
  assert.equal(validateReading({ ...valid, value: 39 }), 'Value must be between 40 and 600 mg/dl.');
  assert.equal(validateReading({ ...valid, value: 100.5 }), 'Value must be between 40 and 600 mg/dl.');
});
test('rejects future dates and invalid slots', () => {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  assert.equal(validateReading({ ...valid, date: tomorrow }), 'Date cannot be in the future.');
  assert.equal(validateReading({ ...valid, timeSlot: 'Midnight' }), 'Please choose a valid time slot.');
});
