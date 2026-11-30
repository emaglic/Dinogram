import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// The app's Vite aliases need resolving when its reducers are exercised in Node.
const require = createRequire(import.meta.url);
const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
const cache = new Map();
let sequence = 0;
globalThis.window = { matchMedia: () => ({ matches: false }) };
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const resolve = spec => {
    if (spec === 'uuid') return { v4: () => `history-test-${++sequence}` };
    if (!spec.startsWith('@/') && !spec.startsWith('.')) return require(spec);
    const base = spec.startsWith('@/') ? path.join(sourceRoot, spec.slice(2)) : path.resolve(path.dirname(file), spec);
    return load([base + '.ts', base + '.tsx', base + '/index.ts'].find(file => fs.existsSync(file)));
  };
  new Function('require', 'module', 'exports', code)(resolve, module, module.exports);
  return module.exports;
}
const actions = load(path.join(sourceRoot, 'state/Chart/chartSlice.ts'));
const reduce = actions.default;
const demo = JSON.parse(fs.readFileSync(new URL('../public/demo1.json', import.meta.url)));
const fresh = () => reduce(undefined, actions.replaceChart(structuredClone(demo.chart)));

test('one multi-node drag creates one history step and preserves editor content through undo/redo', () => {
  let state = fresh();
  const rich = state.present.nodes.find(node => node.type === 'richText');
  const code = state.present.nodes.find(node => node.type === 'code');
  const before = state.present.nodes;
  const steps = state.history.length;
  state = reduce(state, actions.beginNodeGesture());
  for (let i = 1; i <= 20; i++) {
    state = reduce(state, actions.onNodesChange([before.map(node => ({ id: node.id, type: 'position', position: { x: node.position.x + i, y: node.position.y + i }, dragging: true })), null]));
  }
  state = reduce(state, actions.commitNodeGesture(before));
  assert.equal(state.history.length, steps + 1);
  state = reduce(state, actions.updateNodeDataWithoutHistory({ id: rich.id, data: { content: '<p>Latest writing</p>' } }));
  state = reduce(state, actions.updateNodeDataWithoutHistory({ id: code.id, data: { code: { value: 'latest code', language: 'javascript' } } }));
  const after = state.present.nodes.map(node => node.position);
  state = reduce(state, actions.undo());
  assert.deepEqual(state.present.nodes.map(node => node.position), before.map(node => node.position));
  state = reduce(state, actions.redo());
  assert.deepEqual(state.present.nodes.map(node => node.position), after);
  assert.equal(state.present.nodes.find(node => node.id === rich.id).data.content, '<p>Latest writing</p>');
  assert.equal(state.present.nodes.find(node => node.id === code.id).data.code.value, 'latest code');
});

test('ordering snapshots share unchanged nodes and preserve newer text on undo/redo', () => {
  let state = fresh();
  const before = state.present.nodes;
  const rich = before.find(node => node.type === 'richText');
  state = reduce(state, actions.updateNodeOrder([...before].reverse()));
  for (const node of state.present.nodes) assert.equal(node, before.find(original => original.id === node.id));
  state = reduce(state, actions.updateNodeDataWithoutHistory({ id: rich.id, data: { content: '<p>Newer than snapshot</p>' } }));
  state = reduce(state, actions.undo());
  assert.deepEqual(state.present.nodes.map(node => node.id), before.map(node => node.id));
  state = reduce(state, actions.redo());
  assert.deepEqual(state.present.nodes.map(node => node.id), before.map(node => node.id).reverse());
  assert.equal(state.present.nodes.find(node => node.id === rich.id).data.content, '<p>Newer than snapshot</p>');
});

test('property history changes only its target, ignores no-ops and clears redo on a new edit', () => {
  let state = fresh();
  const target = state.present.nodes[0];
  const untouched = state.present.nodes.at(-1);
  state = reduce(state, actions.updateNodeData({ id: target.id, data: { rotation: 37 } }));
  assert.equal(state.present.nodes.at(-1), untouched);
  const changed = state;
  state = reduce(state, actions.updateNodeData({ id: target.id, data: { rotation: 37 } }));
  assert.equal(state, changed);
  state = reduce(state, actions.undo());
  assert.equal(state.present.nodes[0].data.rotation, target.data.rotation);
  assert.equal(state.future.length, 1);
  state = reduce(state, actions.updateNodeData({ id: target.id, data: { rotation: 81 } }));
  assert.equal(state.future.length, 0);
});

test('deletion undo restores original order and editor data', () => {
  let state = fresh();
  const before = state.present.nodes;
  const removed = before.filter(node => ['code', 'richText'].includes(node.type));
  state = reduce(state, actions.deleteNodes(removed));
  assert.equal(state.present.nodes.length, before.length - removed.length);
  state = reduce(state, actions.undo());
  assert.deepEqual(state.present.nodes, before);
  state = reduce(state, actions.redo());
  assert.ok(state.present.nodes.every(node => !removed.some(item => item.id === node.id)));
});

test('node history is bounded to 100 steps', () => {
  let state = fresh(); const id = state.present.nodes[0].id;
  for (let i = 1; i <= 120; i++) state = reduce(state, actions.updateNodeData({ id, data: { rotation: i } }));
  assert.equal(state.history.length, 100);
  for (let i = 0; i < 100; i++) state = reduce(state, actions.undo());
  assert.equal(state.history.length, 0);
  assert.equal(state.present.nodes[0].data.rotation, 20);
});

test('rotation preview produces one history entry and undo/redo restore exact angle', () => {
  let state = fresh();
  const before = state.present.nodes;
  const node = before[0];
  const count = state.history.length;
  state = reduce(state, actions.beginNodeGesture());
  for (let rotation = 1; rotation <= 90; rotation++) state = reduce(state, actions.previewNodeTransform({ id: node.id, rotation }));
  assert.equal(state.history.length, count);
  state = reduce(state, actions.commitNodeGesture(before));
  assert.equal(state.history.length, count + 1);
  state = reduce(state, actions.undo());
  assert.equal(state.present.nodes[0].data.rotation, node.data.rotation);
  state = reduce(state, actions.redo());
  assert.equal(state.present.nodes[0].data.rotation, 90);
});

test('clicking a rotation handle without moving creates no history step for legacy zero angles', () => {
  let state = fresh(); const before = state.present.nodes, count = state.history.length;
  state = reduce(state, actions.beginNodeGesture());
  state = reduce(state, actions.previewNodeTransform({ id: before[0].id, rotation: before[0].data.rotation || 0 }));
  state = reduce(state, actions.commitNodeGesture(before));
  assert.equal(state.history.length, count);
});

test('canceling a transform restores geometry and keeps current text and redo history', () => {
  let state = fresh();
  const node = state.present.nodes.find(node => node.type === 'richText');
  state = reduce(state, actions.updateNodeData({ id: node.id, data: { rotation: 30 } }));
  state = reduce(state, actions.undo());
  const before = state.present.nodes.find(item => item.id === node.id);
  const history = state.history.length, future = state.future.length;
  state = reduce(state, actions.beginNodeGesture());
  state = reduce(state, actions.previewNodeTransform({ id: node.id, position: { x: 50, y: 70 }, width: 500, height: 600, rotation: 45 }));
  state = reduce(state, actions.updateNodeDataWithoutHistory({ id: node.id, data: { content: '<p>Keep this text</p>' } }));
  state = reduce(state, actions.cancelNodeGesture(before));
  const restored = state.present.nodes.find(item => item.id === node.id);
  assert.deepEqual(restored.position, before.position);
  assert.equal(restored.width, before.width); assert.equal(restored.height, before.height);
  assert.equal(restored.data.rotation, before.data.rotation);
  assert.equal(restored.data.content, '<p>Keep this text</p>');
  assert.equal(state.history.length, history); assert.equal(state.future.length, future);
  assert.equal(state.activeNodeGesture, false);
});
