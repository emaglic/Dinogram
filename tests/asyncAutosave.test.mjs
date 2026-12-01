import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsyncAutosaver } from '../src/storage/asyncAutosave.ts';
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return {promise, resolve, reject}; };

test('an asynchronous save never overlaps and drains the newest edit before reporting saved', async () => {
  const first = deferred(), second = deferred(), calls = [], statuses = [];
  const saver = createAsyncAutosaver(async value => { calls.push(value); await (calls.length === 1 ? first.promise : second.promise); }, status => statuses.push(status));
  saver.schedule('initial'); const flushing = saver.flush();
  saver.schedule('intermediate'); saver.schedule('latest');
  assert.deepEqual(calls, ['initial']); assert.equal(saver.hasPending(), true);
  first.resolve(); await tick(); assert.deepEqual(calls, ['initial', 'latest']);
  assert.notEqual(statuses.at(-1), 'saved');
  second.resolve(); await flushing;
  assert.equal(statuses.at(-1), 'saved'); assert.equal(saver.hasPending(), false);
});

test('a failed transaction retains the newer pending edit for retry', async () => {
  const first = deferred(), calls = [];
  const saver = createAsyncAutosaver(async value => { calls.push(value); if (calls.length === 1) await first.promise; }, () => {});
  saver.schedule('old'); const failure = saver.flush();
  saver.schedule('latest'); first.reject(new Error('quota'));
  await assert.rejects(failure, /quota/); assert.equal(saver.hasPending(), true);
  await saver.flush(); assert.deepEqual(calls, ['old', 'latest']); assert.equal(saver.hasPending(), false);
});

test('a failed last edit can be retried and multiple flush callers share one write', async () => {
  let fail = true; const calls = [];
  const saver = createAsyncAutosaver(async value => { calls.push(value); if (fail) throw new Error('storage'); }, () => {});
  saver.schedule('keep me'); const first = saver.flush(); assert.equal(saver.flush(), first);
  await assert.rejects(first); fail = false; await saver.flush();
  assert.deepEqual(calls, ['keep me', 'keep me']);
});

test('trailing autosave coalesces quick edits without a manual flush', async () => {
  const calls = [], done = deferred();
  const saver = createAsyncAutosaver(async value => { calls.push(value); done.resolve(); }, () => {}, 5, 25);
  saver.schedule('one'); saver.schedule('two'); saver.schedule('three');
  await done.promise; await tick(); assert.deepEqual(calls, ['three']); assert.equal(saver.hasPending(), false);
});
