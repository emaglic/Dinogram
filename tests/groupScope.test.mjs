import test from 'node:test';
import assert from 'node:assert/strict';
import {scopePath,scopeIds,interactiveIds,doubleTap} from '../src/utils/groupScope.ts';
const nodes=[{id:'a',type:'group'},{id:'b',type:'group',parentId:'a'},{id:'text',type:'richText',parentId:'b'},{id:'peer',parentId:'a'},{id:'outside'}];
test('scope includes the active group and descendants without ancestors or unrelated nodes',()=>{
  assert.deepEqual([...scopeIds(nodes,'b')],['b','text']);
  assert.deepEqual([...scopeIds(nodes,'a')],['a','b','text','peer']);
  assert.equal(scopeIds(nodes,null).size,5);
});
test('breadcrumb path is ordered from root to current and tolerates deleted/cyclic paths',()=>{
  assert.deepEqual(scopePath(nodes,'b').map(n=>n.id),['a','b']);
  assert.deepEqual(scopePath(nodes,'gone'),[]);
  assert.equal(scopePath([{id:'a',parentId:'b'},{id:'b',parentId:'a'}],'a').length,2);
});
test('double tap requires the same group scope and target, timing and nearby points',()=>{
  const a={id:'b',scope:'a',time:1000,x:50,y:50};
  assert.ok(doubleTap(a,{...a,time:1200,x:55}));
  assert.equal(doubleTap(a,{...a,scope:'b',time:1200}),false);
  assert.equal(doubleTap(a,{...a,id:'text',time:1200}),false);
  assert.equal(doubleTap(a,{...a,time:1500}),false);
  assert.equal(doubleTap(a,{...a,time:1200,x:100}),false);
  assert.equal(doubleTap(null,a),false);
});

test('closed groups expose only their group object until entered, one level at a time',()=>{
  assert.deepEqual([...interactiveIds(nodes,null)],['a','outside']);
  assert.deepEqual([...interactiveIds(nodes,'a')],['b','peer']);
  assert.deepEqual([...interactiveIds(nodes,'b')],['text']);
});

test('locks exclude direct nodes and inherited descendants from all interaction scopes',()=>{
  const tree=nodes.map(n=>({...n,data:{locked:n.id==='a'}}));
  assert.deepEqual([...interactiveIds(tree,null)],['outside']);
  assert.deepEqual([...interactiveIds(tree,'a')],[]);
  assert.deepEqual([...interactiveIds(tree,'b')],[]);
  tree[0].data.locked=false;
  assert.deepEqual([...interactiveIds(tree,'a')],['b','peer']);
});
