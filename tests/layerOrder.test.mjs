import test from 'node:test';
import assert from 'node:assert/strict';
import { getStackedNodes, reorderLayers, placeLayer } from '../src/utils/layerOrder.ts';

const item = (id, parentId, type = 'shape') => ({ id, type, ...(parentId ? { parentId } : {}), position: { x: 20, y: 30 }, width: 100, height: 80, data: { label: id, zIndex: 0, rotation: 0 } });
const fixture = () => [item('g', undefined, 'group'), item('a', 'g'), item('b', 'g'), item('outside'), item('h', undefined, 'group'), item('c', 'h')].map((n, zIndex) => ({ ...n, data: { ...n.data, zIndex } }));
const world = (nodes, id) => {
  let node = nodes.find(n => n.id === id), { x, y } = node.position;
  while (node.parentId) { node = nodes.find(n => n.id === node.parentId); x += node.position.x; y += node.position.y; }
  return { x, y };
};
const ids = nodes => nodes.map(n => n.id);

test('insertion joins at the exact first, middle and last visual sibling slots', () => {
  const before = fixture();
  for (const [beforeId, expected] of [['b', ['outside', 'b', 'a']], ['a', ['b', 'outside', 'a']], [null, ['b', 'a', 'outside']]]) {
    const after = placeLayer(before, 'outside', { parentId: 'g', beforeId });
    assert.deepEqual(after.filter(n => n.parentId === 'g').reverse().map(n => n.id), expected);
    assert.equal(after.find(n => n.id === 'outside').parentId, 'g');
    for (const n of before) assert.deepEqual(world(after, n.id), world(before, n.id));
    assert.ok(after.findIndex(n => n.id === 'g') < after.findIndex(n => n.id === 'outside'));
  }
});

test('insertion removes a member directly before or after its group and transfers between groups', () => {
  const before = fixture();
  const above = placeLayer(before, 'a', { parentId: null, beforeId: 'g' });
  assert.deepEqual(ids(above), ['g', 'b', 'a', 'outside', 'h', 'c']);
  assert.equal(above.find(n => n.id === 'a').parentId, undefined);
  const below = placeLayer(before, 'a', { parentId: null, beforeId: null });
  assert.deepEqual(ids(below), ['a', 'g', 'b', 'outside', 'h', 'c']);
  const transfer = placeLayer(before, 'a', { parentId: 'h', beforeId: 'c' });
  assert.deepEqual(transfer.filter(n => n.parentId === 'h').reverse().map(n => n.id), ['a', 'c']);
  for (const after of [above, below, transfer]) {
    for (const n of before) assert.deepEqual(world(after, n.id), world(before, n.id));
    assert.deepEqual(after.map(n => n.data.zIndex), after.map((_, i) => i));
  }
});

test('insertion supports empty groups, keeps group blocks and rejects invalid/nested/no-op destinations', () => {
  const before = [...fixture(), item('empty', undefined, 'group')];
  assert.equal(placeLayer(before, 'outside', { parentId: 'empty', beforeId: null }).find(n => n.id === 'outside').parentId, 'empty');
  const moved = placeLayer(before, 'g', { parentId: null, beforeId: 'h' });
  assert.deepEqual(ids(moved).slice(moved.findIndex(n => n.id === 'g'), moved.findIndex(n => n.id === 'g') + 3), ['g', 'a', 'b']);
  for (const [id, parentId, beforeId] of [['g', 'h', null], ['outside', 'missing', null], ['outside', 'g', 'c'], ['outside', null, 'outside'], ['a', 'g', null], ['b', 'g', 'a']]) {
    assert.equal(placeLayer(before, id, { parentId, beforeId }), before);
  }
});

test('reordering below a group preserves top-level membership, positions and child labels', () => {
  const before = fixture();
  const after = reorderLayers(before, 'outside', 'g', false);
  assert.deepEqual(ids(after), ['outside', 'g', 'a', 'b', 'h', 'c']);
  assert.equal(after.find(n => n.id === 'outside').parentId, undefined);
  for (const n of before) { assert.deepEqual(world(after, n.id), world(before, n.id)); assert.equal(after.find(v => v.id === n.id).data.label, n.data.label); }
  assert.deepEqual(ids(before), ['g', 'a', 'b', 'outside', 'h', 'c']);
});

test('dropping on a group member reorders the external element around the whole group', () => {
  const before = fixture(), after = reorderLayers(before, 'outside', 'b', false);
  assert.deepEqual(ids(after), ['outside', 'g', 'a', 'b', 'h', 'c']);
  assert.equal(after.find(n => n.id === 'outside').parentId, undefined);
});

test('members reorder within their group while ordinary cross-group row drops leave membership intact', () => {
  const before = fixture(), after = reorderLayers(before, 'a', 'b', true);
  assert.deepEqual(ids(after), ['g', 'b', 'a', 'outside', 'h', 'c']);
  assert.equal(after.find(n => n.id === 'a').parentId, 'g');
  assert.equal(reorderLayers(before, 'a', 'outside', false), before);
  assert.equal(reorderLayers(before, 'a', 'c', false), before);
  assert.equal(reorderLayers(before, 'a', 'g', false), before);
});

test('only an explicit group target adds a member, preserving its canvas position', () => {
  const before = fixture(), after = reorderLayers(before, 'outside', 'drop-target', false, 'g');
  assert.equal(after.find(n => n.id === 'outside').parentId, 'g');
  assert.deepEqual(world(after, 'outside'), world(before, 'outside'));
  assert.deepEqual(ids(after), ['g', 'a', 'b', 'outside', 'h', 'c']);
  assert.deepEqual(after.map(n => n.data.zIndex), [0, 1, 2, 3, 4, 5]);
});

test('explicit transfer and move-out targets preserve canvas positions and all other memberships', () => {
  const before = fixture(), transferred = reorderLayers(before, 'a', 'drop-target', false, 'h');
  assert.equal(transferred.find(n => n.id === 'a').parentId, 'h');
  const outside = reorderLayers(transferred, 'a', 'root-target', false, null);
  assert.equal(outside.find(n => n.id === 'a').parentId, undefined);
  for (const n of before) assert.deepEqual(world(outside, n.id), world(before, n.id));
  assert.equal(outside.find(n => n.id === 'b').parentId, 'g');
});

test('moving a group keeps its children together and cannot nest it through a membership target', () => {
  const before = fixture(), after = reorderLayers(before, 'g', 'h', true);
  assert.deepEqual(ids(after), ['outside', 'h', 'c', 'g', 'a', 'b']);
  assert.equal(reorderLayers(before, 'g', 'drop-target', false, 'h'), before);
});

test('canvas stacking follows list order across groups and after insertion/deletion, without mutating saved nodes', () => {
  const before = fixture(), rendered = getStackedNodes(before);
  assert.deepEqual(rendered.map(n => n.zIndex), [0, 1, 2, 3, 4, 5]);
  assert.ok(before.every(n => n.zIndex === undefined));
  const again = getStackedNodes([...before]);
  assert.ok(again.every((n, i) => n === rendered[i]));
  const edited = [...before]; edited[3] = { ...before[3], position: { x: 200, y: 300 } };
  const changed = getStackedNodes(edited);
  assert.equal(changed[0], rendered[0]); assert.equal(changed[4], rendered[4]);
  assert.notEqual(changed[3], rendered[3]);
  const added = getStackedNodes([...before, item('new')]);
  assert.equal(added.at(-1).zIndex, 6);
  const deleted = getStackedNodes(before.filter(n => n.id !== 'outside'));
  assert.deepEqual(deleted.map(n => n.zIndex), [0, 1, 2, 3, 4]);
});
