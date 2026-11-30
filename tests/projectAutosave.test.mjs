import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectAutosaver } from '../src/hooks/LocalStorage/projectAutosave.ts';

function fakeClock() {
  let now = 0, id = 0;
  const jobs = new Map();
  return {
    now: () => now,
    setTimeout: (callback, delay) => { jobs.set(++id, { callback, at: now + delay }); return id; },
    clearTimeout: timer => jobs.delete(timer),
    advance(ms) {
      const end = now + ms;
      while (true) {
        const job = [...jobs].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!job) break;
        now = job[1].at; jobs.delete(job[0]); job[1].callback();
      }
      now = end;
    },
  };
}

const snapshot = (id, value) => ({ project: { id, name: id }, chart: { nodes: [{ id: 'node', value }], edges: [] } });

test('default clock invokes host timers without an incompatible custom receiver', () => {
  const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
  const writes = [];
  try {
    globalThis.setTimeout = function () { assert.equal(this, undefined); return 1; };
    globalThis.clearTimeout = function () { assert.equal(this, undefined); };
    const saver = createProjectAutosaver(value => writes.push(value));
    saver.schedule(snapshot('a', 'browser timer')); saver.flush();
    assert.deepEqual(writes, [snapshot('a', 'browser timer')]);
  } finally {
    globalThis.setTimeout = originalSet; globalThis.clearTimeout = originalClear;
  }
});

test('coalesces rapid changes without serializing intermediate charts', () => {
  const clock = fakeClock(), writes = [];
  const saver = createProjectAutosaver(value => writes.push(JSON.stringify(value)), { clock });
  for (let i = 0; i < 10; i++) { saver.schedule(snapshot('a', i)); clock.advance(20); }
  assert.equal(writes.length, 0);
  clock.advance(250);
  assert.equal(writes.length, 1);
  assert.equal(JSON.parse(writes[0]).chart.nodes[0].value, 9);
});

test('continuous editing is saved within maxWait, then trailing changes are saved', () => {
  const clock = fakeClock(), writes = [];
  const saver = createProjectAutosaver(value => writes.push({ at: clock.now(), value }), { clock });
  for (let i = 0; i < 30; i++) { saver.schedule(snapshot('a', i)); clock.advance(50); }
  assert.equal(writes[0].at, 1000);
  clock.advance(250);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].value.chart.nodes[0].value, 29);
});

test('project switches flush the prior project without mixing metadata and chart', () => {
  const clock = fakeClock(), writes = [];
  const saver = createProjectAutosaver(value => writes.push(value), { clock });
  saver.schedule(snapshot('a', 'first'));
  saver.schedule(snapshot('b', 'second'));
  assert.deepEqual(writes, [snapshot('a', 'first')]);
  saver.flush();
  assert.deepEqual(writes, [snapshot('a', 'first'), snapshot('b', 'second')]);
  clock.advance(2000);
  assert.equal(writes.length, 2);
});

test('lifecycle flush saves the latest pending snapshot once, including an empty chart', () => {
  const clock = fakeClock(), writes = [];
  const saver = createProjectAutosaver(value => writes.push(value), { clock });
  saver.schedule(snapshot('a', 'before delete'));
  const empty = { project: { id: 'a' }, chart: { nodes: [], edges: [] } };
  saver.schedule(empty); saver.flush(); saver.flush(); clock.advance(2000);
  assert.deepEqual(writes, [empty]);
});

test('failed writes retain pending changes and clear the error after successful retry', () => {
  const clock = fakeClock(), errors = [], writes = [];
  let full = true;
  const failure = new Error('Quota exceeded');
  const saver = createProjectAutosaver(value => { if (full) throw failure; writes.push(value); }, { clock, onError: error => errors.push(error) });
  saver.schedule(snapshot('a', 'first')); clock.advance(250);
  assert.equal(errors.at(-1), failure); assert.equal(writes.length, 0);
  saver.schedule(snapshot('a', 'latest')); full = false; saver.flush();
  assert.deepEqual(writes, [snapshot('a', 'latest')]); assert.equal(errors.at(-1), null);
});

test('failed project remains pending across a project switch', () => {
  const clock = fakeClock(), writes = [];
  let failA = true;
  const saver = createProjectAutosaver(value => { if (value.project.id === 'a' && failA) throw new Error('Full'); writes.push(value); }, { clock });
  saver.schedule(snapshot('a', 'draft a')); saver.schedule(snapshot('b', 'draft b'));
  clock.advance(250);
  assert.deepEqual(writes, [snapshot('b', 'draft b')]);
  failA = false; saver.flush();
  assert.deepEqual(writes, [snapshot('b', 'draft b'), snapshot('a', 'draft a')]);
});
