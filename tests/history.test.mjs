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
    return load([base, base + '.ts', base + '.tsx', base + '/index.ts'].find(file => fs.existsSync(file) && fs.statSync(file).isFile()));
  };
  new Function('require', 'module', 'exports', code)(resolve, module, module.exports);
  return module.exports;
}
const actions = load(path.join(sourceRoot, 'state/Chart/chartSlice.ts'));
const reduce = actions.default;
const demo = JSON.parse(fs.readFileSync(new URL('../public/demo1.json', import.meta.url)));
const fresh = () => reduce(undefined, actions.replaceChart(structuredClone(demo.chart)));

test('opening a project resets history and cannot undo into the previous project', () => {
  let state = fresh();
  state = reduce(state, actions.updateNodeOrder([...state.present.nodes].reverse()));
  state = reduce(state, actions.undo());
  const document = { nodes: [], edges: [], timestamp: 1 };
  state = reduce(state, actions.loadChart(document));
  assert.equal(state.history.length, 0); assert.equal(state.future.length, 0);
  assert.equal(state.historyLockUntil, null); assert.equal(state.activeNodeGesture, false);
  state = reduce(state, actions.undo());
  assert.deepEqual(state.present.nodes, []);
  state = reduce(state, actions.redo());
  assert.deepEqual(state.present.nodes, []);
});

test('a new element or line order immediately after undo/redo records a step and clears the old redo branch', () => {
  for (const [key, action] of [['nodes', actions.updateNodeOrder], ['edges', actions.updateEdgeOrder]]) {
    let state = fresh();
    const original = state.present[key];
    state = reduce(state, action([...original].reverse()));
    state = reduce(state, actions.undo());
    assert.ok(state.historyLockUntil > Date.now());
    const replacement = [...original.slice(1), original[0]];
    const count = state.history.length;
    state = reduce(state, action(replacement));
    assert.equal(state.history.length, count + 1);
    assert.equal(state.future.length, 0);
    assert.deepEqual(state.present[key], replacement);
    state = reduce(state, actions.undo());
    assert.deepEqual(state.present[key], original);
    state = reduce(state, actions.redo());
    assert.deepEqual(state.present[key], replacement);
    const another = [...original.slice(2), ...original.slice(0, 2)];
    const afterRedoCount = state.history.length;
    state = reduce(state, action(another));
    assert.equal(state.history.length, afterRedoCount + 1);
    state = reduce(state, actions.undo());
    assert.deepEqual(state.present[key], replacement);
  }
});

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

const groupFixture = () => {
  const template = structuredClone(demo.chart.nodes.find(node => node.type === 'shape'));
  const child = (id, x, y) => ({ ...structuredClone(template), id, parentId: 'group', position: { x, y }, width: 100, height: 60, selected: false, data: { ...structuredClone(template.data), rotation: 0 } });
  return reduce(undefined, actions.replaceChart({ nodes: [
    { ...structuredClone(template), id: 'group', type: 'group', position: { x: 200, y: 300 }, width: 1, height: 1 },
    child('a', 24, 24), child('b', 224, 124),
  ], edges: [] }));
};
const world = (state, id) => {
  const byId = new Map(state.present.nodes.map(node => [node.id, node]));
  let node = byId.get(id), x = node.position.x, y = node.position.y;
  while (node.parentId) { node = byId.get(node.parentId); x += node.position.x; y += node.position.y; }
  return { x, y };
};

test('loading stale groups fits their members without moving them on the canvas', () => {
  const state = groupFixture(), group = state.present.nodes[0];
  assert.deepEqual(world(state, 'a'), { x: 224, y: 324 });
  assert.deepEqual(world(state, 'b'), { x: 424, y: 424 });
  assert.equal(group.width, 348); assert.equal(group.height, 208);
  assert.equal(reduce(state, { type: 'unrelated' }), state);
});

test('grouped drag grows and shrinks frame, preserves siblings, and replays in one step', () => {
  let state = groupFixture();
  const before = state.present.nodes, count = state.history.length, sibling = world(state, 'b');
  state = reduce(state, actions.beginNodeGesture());
  for (let i = 1; i <= 10; i++) {
    state = reduce(state, actions.onNodesChange([[{ id: 'a', type: 'position', position: { x: 24 - 20 * i, y: 24 - 10 * i }, dragging: true }], null]));
  }
  state = reduce(state, actions.onNodesChange([[{ id: 'a', type: 'position', dragging: false }], null]));
  state = reduce(state, actions.commitNodeGesture(before));
  const after = state.present.nodes;
  assert.deepEqual(world(state, 'a'), { x: 24, y: 224 });
  assert.deepEqual(world(state, 'b'), sibling);
  assert.equal(state.present.nodes[0].width, 548);
  assert.equal(state.history.length, count + 1);
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes, before);
  state = reduce(state, actions.redo()); assert.deepEqual(state.present.nodes, after);
  state = reduce(state, actions.beginNodeGesture());
  const start = state.present.nodes;
  state = reduce(state, actions.onNodesChange([[{ id: 'a', type: 'position', position: { x: 224, y: 124 }, dragging: true }], null]));
  state = reduce(state, actions.commitNodeGesture(start));
  assert.equal(state.present.nodes[0].width, 348);
  assert.deepEqual(world(state, 'b'), sibling);
});

test('rotation and resize include visual corners, cancel safely, and preserve editor content', () => {
  let state = groupFixture(); const before = state.present.nodes, count = state.history.length;
  state = reduce(state, actions.beginNodeGesture());
  state = reduce(state, actions.previewNodeTransform({ id: 'a', rotation: 90, width: 180, height: 80, position: { x: -100, y: -100 } }));
  state = reduce(state, actions.cancelNodeGesture(before[1]));
  assert.deepEqual(state.present.nodes, before); assert.equal(state.history.length, count);
  state = reduce(state, actions.updateNodeData({ id: 'a', data: { rotation: 90 } }));
  const group = state.present.nodes[0];
  assert.equal(group.position.y, 280); assert.equal(group.height, 228);
  assert.deepEqual(world(state, 'a'), { x: 224, y: 324 });
  assert.deepEqual(world(state, 'b'), { x: 424, y: 424 });
  const after = state.present.nodes;
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes, before);
  state = reduce(state, actions.redo()); assert.deepEqual(state.present.nodes, after);
});

test('deleting a member shrinks its group and undo restores complete geometry', () => {
  let state = groupFixture(); const before = state.present.nodes;
  state = reduce(state, actions.deleteNodes([before[2]]));
  assert.equal(state.present.nodes[0].width, 148); assert.equal(state.present.nodes[0].height, 108);
  assert.deepEqual(world(state, 'a'), { x: 224, y: 324 });
  const after = state.present.nodes;
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes, before);
  state = reduce(state, actions.redo()); assert.deepEqual(state.present.nodes, after);
});

test('moving a group keeps its member layout and JSON reload retains fitted bounds', () => {
  let state = groupFixture(); const before = state.present.nodes;
  state = reduce(state, actions.beginNodeGesture());
  state = reduce(state, actions.onNodesChange([[{ id: 'group', type: 'position', position: { x: 400, y: 500 }, dragging: true }], null]));
  state = reduce(state, actions.commitNodeGesture(before));
  assert.deepEqual(state.present.nodes.slice(1), before.slice(1));
  assert.deepEqual(world(state, 'a'), { x: 424, y: 524 });
  const after = state.present.nodes;
  const loaded = reduce(undefined, actions.replaceChart(JSON.parse(JSON.stringify(state.present))));
  assert.deepEqual(loaded.present.nodes, after);
});

test('a grouped property edit remains a separate undo step before the next gesture', () => {
  let state = groupFixture(); const original = state.present.nodes;
  state = reduce(state, actions.updateNodeData({ id: 'a', data: { rotation: 37 } }));
  const rotated = state.present.nodes, count = state.history.length;
  state = reduce(state, actions.beginNodeGesture());
  state = reduce(state, actions.previewNodeTransform({ id: 'a', width: 200, height: 140 }));
  state = reduce(state, actions.commitNodeGesture(rotated));
  assert.equal(state.history.length, count + 1);
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes, rotated);
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes, original);
});

test('member additions fit the group and preserve world positions through undo/redo', () => {
  let state = groupFixture(); const before = state.present.nodes;
  const added = { ...structuredClone(before[1]), id: 'added', position: { x: -300, y: -200 } };
  state = reduce(state, actions.createNode(added));
  const after = state.present.nodes;
  assert.deepEqual(world(state, 'added'), { x: -100, y: 100 });
  assert.deepEqual(world(state, 'b'), { x: 424, y: 424 });
  state = reduce(state, actions.undo()); assert.deepEqual(state.present.nodes.map(n => [n.id, n.position, n.width, n.height]), before.map(n => [n.id, n.position, n.width, n.height]));
  state = reduce(state, actions.redo()); assert.deepEqual(state.present.nodes, after);
});

test('fitted group snapshots preserve newer rich text on undo and redo', () => {
  let state = groupFixture();
  const rich = { ...state.present.nodes[1], type: 'richText', data: { ...state.present.nodes[1].data, content: '<p>Original</p>' } };
  state = reduce(state, actions.updateNode(rich));
  state = reduce(state, actions.updateNodeData({ id: 'a', data: { rotation: 45 } }));
  state = reduce(state, actions.updateNodeDataWithoutHistory({ id: 'a', data: { content: '<p>Keep new writing</p>' } }));
  state = reduce(state, actions.undo());
  assert.equal(state.present.nodes.find(n => n.id === 'a').data.content, '<p>Keep new writing</p>');
  assert.equal(state.present.nodes.find(n => n.id === 'a').data.rotation, 0);
  state = reduce(state, actions.redo());
  assert.equal(state.present.nodes.find(n => n.id === 'a').data.content, '<p>Keep new writing</p>');
  assert.equal(state.present.nodes.find(n => n.id === 'a').data.rotation, 45);
});

const affine = load(path.join(sourceRoot, 'utils/affine.ts'));
test('nested grouping, transformed ungroup, duplication and deletion retain complete undoable subtrees', () => {
  let state=groupFixture();
  state=reduce(state,actions.selectNodeIds(['group']));
  const outside={...structuredClone(state.present.nodes.find(n=>n.id==='b')),id:'outside',parentId:undefined,selected:true,position:{x:700,y:500}};
  state=reduce(state,actions.createNode(outside));
  state=reduce(state,actions.selectNodeIds(['group','outside']));
  state=reduce(state,actions.groupSelectedNodes());
  const outer=state.present.nodes.find(n=>n.selected);assert.equal(outer.type,'group');assert.equal(state.present.nodes.find(n=>n.id==='group').parentId,outer.id);
  const before=state.present.nodes,count=state.history.length;
  state=reduce(state,actions.beginNodeGesture());
  state=reduce(state,actions.previewSelectionTransform(affine.transformSelection(before,[1.8,0,0,0.6,20,40],true)));
  state=reduce(state,actions.commitNodeGesture(before));const after=state.present.nodes;
  assert.equal(state.history.length,count+1);
  state=reduce(state,actions.undo());assert.deepEqual(state.present.nodes,before);
  state=reduce(state,actions.redo());assert.deepEqual(state.present.nodes,after);
  const worlds=affine.worldMatrices(after);
  state=reduce(state,actions.ungroupSelectedNodes());
  const next=affine.worldMatrices(state.present.nodes);
  for(const id of ['a','b','group','outside'])worlds.get(id).forEach((v,i)=>assert.ok(Math.abs(v-next.get(id)[i])<1e-7));
  state=reduce(state,actions.selectNodeIds(['group']));const original=state.present.nodes;
  state={...state,historyLockUntil:null};
  state=reduce(state,actions.duplicateNodes([state.present.nodes.find(n=>n.id==='group')]));
  const copy=state.present.nodes.find(n=>n.selected);assert.equal(copy.type,'group');
  assert.equal(state.present.nodes.filter(n=>n.parentId===copy.id).length,2);
  state=reduce(state,actions.undo());assert.deepEqual(state.present.nodes,original);
});

test('deleting a group removes descendant connection endpoints and undo restores the complete project',()=>{
  let state=groupFixture();const edge={...structuredClone(demo.chart.edges[0]),id:'linked',source:'a',target:'b'};
  state=reduce(state,actions.replaceChart({...state.present,edges:[edge]}));const before=state.present;
  state=reduce(state,actions.deleteNodes([state.present.nodes.find(n=>n.id==='group')]));
  assert.equal(state.present.nodes.length,0);assert.equal(state.present.edges.length,0);
  state=reduce(state,actions.undo());assert.deepEqual(state.present.nodes,before.nodes);assert.deepEqual(state.present.edges,before.edges);
});

test('shared documents survive all placements being removed and are re-added with latest content',()=>{
  let state=fresh();const first=state.present.nodes.find(n=>n.type==='richText'),id=first.data.contentAssetId;
  state=reduce(state,actions.createNode({...first,id:'linked-document',position:{x:850,y:500},selected:false}));
  state=reduce(state,actions.updateNodeDataWithoutHistory({id:first.id,data:{content:'<p>Shared latest draft</p>'}}));
  assert.equal(state.present.nodes.find(n=>n.id==='linked-document').data.content,'<p>Shared latest draft</p>');
  state=reduce(state,actions.deleteNodes(state.present.nodes.filter(n=>n.data.contentAssetId===id)));
  assert.ok(state.contentAssets.some(a=>a.id===id&&a.content==='<p>Shared latest draft</p>'));
  state=reduce(state,actions.updateContentAsset({id,content:'<p>Updated while unplaced</p>'}));
  state=reduce(state,actions.createNode({...first,id:'restored-document'}));
  assert.equal(state.present.nodes.find(n=>n.id==='restored-document').data.content,'<p>Updated while unplaced</p>');
  assert.equal(state.present.nodes.find(n=>n.id==='restored-document').data.contentAssetId,id);
});
test('asset undo is shared and canvas undo restores placements without rolling content back',()=>{
  let state=fresh();const first=state.present.nodes.find(n=>n.type==='richText'),id=first.data.contentAssetId,original=first.data.content;
  state=reduce(state,actions.createNode({...first,id:'linked-history'}));
  state=reduce(state,actions.updateNodeDataWithoutHistory({id:first.id,data:{content:'<p>One shared edit</p>'}}));
  state=reduce(state,actions.undoContentAsset(id));
  assert.ok(state.present.nodes.filter(n=>n.data.contentAssetId===id).every(n=>n.data.content===original));
  state=reduce(state,actions.redoContentAsset(id));
  assert.ok(state.present.nodes.filter(n=>n.data.contentAssetId===id).every(n=>n.data.content==='<p>One shared edit</p>'));
  state=reduce(state,actions.undo());assert.equal(state.present.nodes.some(n=>n.id==='linked-history'),false);
  state=reduce(state,actions.updateContentAsset({id,content:'<p>Newer canonical content</p>'}));
  state=reduce(state,actions.redo());
  assert.equal(state.present.nodes.find(n=>n.id==='linked-history').data.content,'<p>Newer canonical content</p>');
});
test('shared code language/content do not share placement geometry or appearance',()=>{
  let state=fresh();const base=state.present.nodes.find(n=>n.type==='richText');
  const code={...base,id:'code-source',type:'code',data:{...base.data,contentAssetId:undefined,code:{value:'const x=1;',language:'javascript'}}};
  state=reduce(state,actions.createNode(code));const first=state.present.nodes.find(n=>n.id==='code-source');
  state=reduce(state,actions.createNode({...first,id:'code-second',width:700,position:{x:900,y:200}}));
  state=reduce(state,actions.updateNodeData({id:'code-source',data:{code:{value:'print(2)',language:'python'}}}));
  const second=state.present.nodes.find(n=>n.id==='code-second');assert.deepEqual(second.data.code,{value:'print(2)',language:'python'});assert.equal(second.width,700);assert.deepEqual(second.position,{x:900,y:200});
});
test('opening a different project cannot leak prior content-library assets or undo',()=>{
  let state=fresh();assert.ok(state.contentAssets.length);
  state=reduce(state,actions.loadChart({nodes:[],edges:[],timestamp:1}));assert.deepEqual(state.contentAssets,[]);assert.deepEqual(state.contentHistory,[]);
});

test('linked media shares its source while file replacement detaches only that placement',()=>{
  let state=fresh();const template=state.present.nodes.find(n=>n.type==='image');
  state=reduce(state,actions.createNode({...template,id:'link-one',data:{...template.data,contentAssetId:undefined,image:{src:'https://example.com/a.png',size:'contain'}}}));
  const first=state.present.nodes.find(n=>n.id==='link-one'),assetId=first.data.contentAssetId;
  state=reduce(state,actions.createNode({...first,id:'link-two',data:{...first.data,image:{...first.data.image,size:'cover'}}}));
  state=reduce(state,actions.updateNodeData({id:'link-one',data:{image:{src:'https://example.com/b.png',size:'contain'}}}));
  assert.equal(state.present.nodes.find(n=>n.id==='link-two').data.image.src,'https://example.com/b.png');assert.equal(state.present.nodes.find(n=>n.id==='link-two').data.image.size,'cover');
  state=reduce(state,actions.updateNodeData({id:'link-one',data:{image:{src:'',assetId:'local-file',size:'contain'}}}));
  const local=state.present.nodes.find(n=>n.id==='link-one');assert.equal(local.data.image.src,'');assert.equal(local.data.image.assetId,'local-file');assert.equal(local.data.contentAssetId,undefined);
  state=reduce(state,actions.undo());assert.equal(state.present.nodes.find(n=>n.id==='link-one').data.image.src,'https://example.com/b.png');
  state=reduce(state,actions.redo());assert.equal(state.present.nodes.find(n=>n.id==='link-one').data.image.src,'');assert.equal(state.present.nodes.find(n=>n.id==='link-one').data.image.assetId,'local-file');
  assert.equal(state.contentAssets.find(a=>a.id===assetId).content,'https://example.com/b.png');
  state=reduce(state,actions.updateNodeData({id:'link-one',data:{image:{src:'https://example.com/c.png',size:'contain'}}}));
  assert.equal(state.present.nodes.find(n=>n.id==='link-one').data.image.src,'https://example.com/c.png');
  assert.notEqual(state.present.nodes.find(n=>n.id==='link-one').data.contentAssetId,assetId);
  assert.equal(state.present.nodes.find(n=>n.id==='link-two').data.image.src,'https://example.com/b.png');
});


test('asset-only creation and naming do not create placements or canvas undo steps', () => {
  let state = reduce(undefined, actions.loadChart({nodes:[],edges:[],timestamp:1}));
  const asset = {id:'standalone-document',name:'Untitled document',kind:'richText',content:'',defaults:{width:640,height:360,data:{}}};
  state = reduce(state, actions.addContentAsset(asset));
  state = reduce(state, actions.addContentAsset({...asset,content:'must not overwrite'}));
  assert.equal(state.contentAssets.length,1);
  state = reduce(state, actions.renameContentAsset({id:asset.id,name:'  Research draft  '}));
  state = reduce(state, actions.renameContentAsset({id:asset.id,name:'  '}));
  state = reduce(state, actions.updateContentAsset({id:asset.id,content:'<p>Written off canvas</p>'}));
  assert.equal(state.contentAssets[0].name,'Research draft');
  assert.deepEqual(state.present.nodes,[]);
  assert.equal(state.history.length,0);
  state = reduce(state, actions.undoContentAsset(asset.id));
  assert.equal(state.contentAssets[0].content,'');
  assert.equal(state.contentAssets[0].name,'Research draft');
  state = reduce(state, actions.redoContentAsset(asset.id));
  assert.equal(state.contentAssets[0].content,'<p>Written off canvas</p>');
});

test('asset title and content changes preserve every placement layout and local label', () => {
  let state=fresh(); const first=state.present.nodes.find(node=>node.type==='richText');
  state=reduce(state,actions.createNode({...first,id:'focused-copy',width:777,position:{x:800,y:300},data:{...first.data,label:'Local canvas label'}}));
  const before=state.present.nodes.map(node=>({...node,data:{...node.data,content:undefined}}));
  const historyCount=state.history.length;
  state=reduce(state,actions.renameContentAsset({id:first.data.contentAssetId,name:'Canonical document title'}));
  state=reduce(state,actions.updateContentAsset({id:first.data.contentAssetId,content:'<p>Focused view edit</p>'}));
  assert.deepEqual(state.present.nodes.map(node=>({...node,data:{...node.data,content:undefined}})),before);
  assert.equal(state.history.length,historyCount);
  assert.ok(state.present.nodes.filter(node=>node.data.contentAssetId===first.data.contentAssetId).every(node=>node.data.content==='<p>Focused view edit</p>'));
});

test('locking a selected group deselects its subtree and rejects selection and movement until unlock',()=>{
  let state=groupFixture();
  state=reduce(state,actions.selectNodeIds(['group','a']));
  state=reduce(state,actions.updateNodeData({id:'group',data:{locked:true}}));
  assert.ok(state.present.nodes.every(n=>n.data.locked&&!n.selected));
  const locked=structuredClone(state.present.nodes);
  state=reduce(state,actions.selectNodeIds(['group','a','b']));
  state=reduce(state,actions.onSelectNode({id:'a',keyboardKeys:{ctrl:true}}));
  state=reduce(state,actions.onNodesChange([[{type:'select',id:'group',selected:true},{type:'position',id:'group',position:{x:999,y:999}}],null]));
  assert.deepEqual(state.present.nodes,locked);
  state=reduce(state,actions.undo());
  assert.ok(state.present.nodes.every(n=>!n.data.locked));
  state=reduce(state,actions.redo());
  assert.ok(state.present.nodes.every(n=>n.data.locked&&!n.selected));
  state=reduce(state,actions.updateNodeData({id:'group',data:{locked:false}}));
  state=reduce(state,actions.selectNodeIds(['group']));
  assert.equal(state.present.nodes.find(n=>n.id==='group').selected,true);
});

test('an individually locked element cannot be selected or moved while its peer remains usable',()=>{
  let state=groupFixture();
  state=reduce(state,actions.updateNodeData({id:'a',data:{locked:true}}));
  const before=state.present.nodes.find(n=>n.id==='a');
  state=reduce(state,actions.selectNodeIds(['a','b']));
  assert.equal(state.present.nodes.find(n=>n.id==='a').selected,false);
  assert.equal(state.present.nodes.find(n=>n.id==='b').selected,true);
  state=reduce(state,actions.onNodesChange([[{type:'position',id:'a',position:{x:800,y:900}}],null]));
  assert.deepEqual(state.present.nodes.find(n=>n.id==='a'),before);
});

test('drawing assets share flattened pixels while preserving placement layout and per-gesture undo',()=>{
  let state=fresh();const node=state.present.nodes.find(n=>n.type==='drawing');assert.ok(node);
  const id=node.data.contentAssetId,asset=state.contentAssets.find(a=>a.id===id);assert.equal(asset.kind,'drawing');
  const initial=asset.content,layout=structuredClone(node.position),historyCount=state.history.length;
  state=reduce(state,actions.updateContentAsset({id,content:'data:image/png;base64,first'}));
  state=reduce(state,actions.updateContentAsset({id,content:'data:image/png;base64,second'}));
  assert.equal(state.contentHistory.find(h=>h.id===id).past.length,2,'rapid completed actions must not coalesce');
  assert.equal(state.present.nodes.find(n=>n.id===node.id).data.drawing.base64,'data:image/png;base64,second');
  assert.deepEqual(state.present.nodes.find(n=>n.id===node.id).position,layout);assert.equal(state.history.length,historyCount);
  state=reduce(state,actions.undoContentAsset(id));assert.equal(state.contentAssets.find(a=>a.id===id).content,'data:image/png;base64,first');
  state=reduce(state,actions.undoContentAsset(id));assert.equal(state.contentAssets.find(a=>a.id===id).content,initial);
  state=reduce(state,actions.redoContentAsset(id));assert.equal(state.present.nodes.find(n=>n.id===node.id).data.drawing.base64,'data:image/png;base64,first');
  const count=state.history.length;
  state=reduce(state,actions.updateNodeData({id:node.id,data:{drawing:{...node.data.drawing,base64:'data:image/png;base64,canvas'}}}));
  assert.equal(state.contentAssets.find(a=>a.id===id).content,'data:image/png;base64,canvas');assert.equal(state.history.length,count,'pixel edits must not create competing layout undo');
});

test('drawing background changes synchronize all placements and have shared undo without touching pixels or layout',()=>{
  let state=fresh();const node=state.present.nodes.find(n=>n.type==='drawing'),id=node.data.contentAssetId;
  state=reduce(state,actions.createNode({...structuredClone(node),id:'shared-drawing-background',position:{x:1200,y:900}}));
  const before=state.contentAssets.find(a=>a.id===id),layoutHistory=state.history.length;
  const layout=state.present.nodes.filter(n=>n.data.contentAssetId===id).map(n=>({id:n.id,position:n.position,width:n.width,height:n.height,rotation:n.data.rotation}));
  state=reduce(state,actions.updateDrawingAssetBackground({id,backgroundColor:'#235780'}));
  state=reduce(state,actions.updateDrawingAssetBackground({id,displayBackgroundColor:false}));
  for(const n of state.present.nodes.filter(n=>n.data.contentAssetId===id)){assert.equal(n.data.drawing.backgroundColor,'#235780');assert.equal(n.data.drawing.displayBackgroundColor,false);}
  assert.equal(state.contentAssets.find(a=>a.id===id).content,before.content);assert.equal(state.history.length,layoutHistory);
  state=reduce(state,actions.updateNodeData({id:node.id,data:{drawing:{...state.present.nodes.find(n=>n.id===node.id).data.drawing,backgroundColor:'#ff9900',displayBackgroundColor:true}}}));
  assert.equal(state.contentAssets.find(a=>a.id===id).defaults.data.drawing.backgroundColor,'#ff9900');
  for(const n of state.present.nodes.filter(n=>n.data.contentAssetId===id)){assert.equal(n.data.drawing.backgroundColor,'#ff9900');assert.equal(n.data.drawing.displayBackgroundColor,true);}
  assert.equal(state.history.length,layoutHistory,'shared appearance must not create competing layout undo');
  state=reduce(state,actions.undoContentAsset(id));
  for(const n of state.present.nodes.filter(n=>n.data.contentAssetId===id)){assert.equal(n.data.drawing.backgroundColor,'#235780');assert.equal(n.data.drawing.displayBackgroundColor,false);}
  state=reduce(state,actions.redoContentAsset(id));assert.equal(state.contentAssets.find(a=>a.id===id).defaults.data.drawing.backgroundColor,'#ff9900');
  assert.deepEqual(state.present.nodes.filter(n=>n.data.contentAssetId===id).map(n=>({id:n.id,position:n.position,width:n.width,height:n.height,rotation:n.data.rotation})),layout);
  assert.equal(state.contentAssets.find(a=>a.id===id).content,before.content);
  assert.equal(state.contentAssets.find(a=>a.id===id).drawingBackground,undefined,'background snapshots must not duplicate stored asset settings');
  state=reduce(state,actions.updateContentAsset({id,content:'data:image/png;base64,painted'}));
  state=reduce(state,actions.undoContentAsset(id));
  assert.equal(state.contentAssets.find(a=>a.id===id).content,before.content);
  assert.equal(state.contentAssets.find(a=>a.id===id).defaults.data.drawing.backgroundColor,'#ff9900','undoing paint must preserve the latest background');
  const unchanged=state;state=reduce(state,actions.updateDrawingAssetBackground({id,backgroundColor:'invalid'}));assert.equal(state,unchanged);
  const code=state.contentAssets.find(a=>a.kind==='code');const codeBefore=structuredClone(code);
  state=reduce(state,actions.updateDrawingAssetBackground({id:code.id,backgroundColor:'#ff0000'}));assert.deepEqual(state.contentAssets.find(a=>a.id===code.id),codeBefore);
});
