import test from 'node:test';
import assert from 'node:assert/strict';
import { projectLayerInsertion, noInsertion } from '../src/utils/layerInsertion.ts';

const row = (id, top, options = {}) => ({ id, top, bottom: top + 40, left: 100, parentId: null, ...options });
const rows = [row('above', 0), row('g', 40, { isGroup: true, expanded: true }), row('b', 80, { parentId: 'g' }), row('a', 120, { parentId: 'g' }), row('below', 160)];
const active = { id: 'outside' };
const project = (x, y, list = rows, moving = active) => projectLayerInsertion(list, moving, { x, y });

test('group bottom boundary distinguishes last-inside from after the entire group', () => {
  const inside = project(150, 157), outside = project(110, 157);
  assert.deepEqual(inside.placement, { parentId: 'g', beforeId: null });
  assert.deepEqual(inside.line, { rowId: 'a', edge: 'bottom', depth: 1 });
  assert.deepEqual(outside.placement, { parentId: null, beforeId: 'below' });
  assert.deepEqual(outside.line, { rowId: 'a', edge: 'bottom', depth: 0 });
});

test('expanded header offers first child immediately, and exact middle sibling slots', () => {
  assert.deepEqual(project(150, 60).placement, { parentId: 'g', beforeId: 'b' });
  assert.deepEqual(project(150, 117).placement, { parentId: 'g', beforeId: 'a' });
  assert.deepEqual(project(150, 123).placement, { parentId: 'g', beforeId: 'a' });
  assert.deepEqual(project(150, 42).placement, { parentId: null, beforeId: 'g' });
});

test('collapsed header center offers expansion only; its edges reorder without joining', () => {
  const collapsed = [rows[0], row('g', 40, { isGroup: true }), row('below', 80)];
  assert.deepEqual(project(150, 60, collapsed), { placement: null, line: null, hoverGroupId: 'g' });
  assert.deepEqual(project(150, 42, collapsed).placement, { parentId: null, beforeId: 'g' });
  assert.deepEqual(project(150, 78, collapsed).placement, { parentId: null, beforeId: 'below' });
  assert.equal(project(150, 90, collapsed).hoverGroupId, null);
});

test('empty groups expose an indented first-member destination', () => {
  const empty = [row('g', 0, { isGroup: true, expanded: true }), row('empty:g', 40, { parentId: 'g', empty: true })];
  assert.deepEqual(project(150, 55, empty).placement, { parentId: 'g', beforeId: null });
  assert.deepEqual(project(110, 75, empty).placement, { parentId: null, beforeId: null });
});

test('group dragging stays at root depth and positions its whole block', () => {
  const result = project(150, 117, rows, { id: 'other-group', isGroup: true });
  assert.deepEqual(result.placement, { parentId: null, beforeId: 'below' });
  assert.deepEqual(result.line, { rowId: 'a', edge: 'bottom', depth: 0 });
  assert.deepEqual(project(150, 60, rows, { id: 'g', isGroup: true }), noInsertion);
});

test('flat lists use the same exact before/after insertion convention, including both ends', () => {
  const flat = [row('first', 0), row('second', 40)];
  assert.deepEqual(project(150, -1, flat).placement, { parentId: null, beforeId: 'first' });
  assert.deepEqual(project(150, 38, flat).placement, { parentId: null, beforeId: 'second' });
  assert.deepEqual(project(150, 82, flat).placement, { parentId: null, beforeId: null });
  assert.deepEqual(project(150, 20, []), noInsertion);
});
