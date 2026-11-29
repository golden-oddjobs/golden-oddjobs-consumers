import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isApprovedPayment, parseEvent } from '../src/shared/events.js';
import { withRetries } from '../src/shared/consumer.js';

const valid = { eventId: 'e1', type: 'PAYMENT_APPROVED', occurredAt: '2026-11-29T02:30:00Z' };
const silent = { error: () => {} };

test('parseEvent accepts a valid event', () => {
  assert.deepEqual(parseEvent(Buffer.from(JSON.stringify(valid))), valid);
});

test('parseEvent rejects malformed JSON, empty values and missing fields', () => {
  assert.equal(parseEvent(Buffer.from('{not json')), null);
  assert.equal(parseEvent(null), null);
  assert.equal(parseEvent(Buffer.from(JSON.stringify({ type: 'X' }))), null);
});

test('isApprovedPayment only accepts approved payments', () => {
  assert.equal(isApprovedPayment(valid), true);
  assert.equal(isApprovedPayment({ ...valid, type: 'PAYMENT_REJECTED' }), false);
});

test('withRetries succeeds after a failure', async () => {
  let calls = 0;
  const ok = await withRetries(async () => { calls += 1; if (calls < 2) throw new Error('boom'); }, valid,
    { maxAttempts: 3, baseDelayMs: 1, log: silent });
  assert.equal(ok, true);
  assert.equal(calls, 2);
});

test('withRetries gives up after maxAttempts', async () => {
  let calls = 0;
  const ok = await withRetries(async () => { calls += 1; throw new Error('boom'); }, valid,
    { maxAttempts: 3, baseDelayMs: 1, log: silent });
  assert.equal(ok, false);
  assert.equal(calls, 3);
});
