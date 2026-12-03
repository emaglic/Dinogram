import test from 'node:test';
import assert from 'node:assert/strict';
import { bounds, localMatrix, multiply, point, rotate, transformSelection, translate, worldMatrices } from '../src/utils/affine.ts';
import { canGroup, reparentNode, selectionTarget, validHierarchy } from '../src/utils/groupHierarchy.ts';
import { fitGroupBounds } from '../src/utils/groupBounds.ts';
import { placeLayer } from '../src/utils/layerOrder.ts';

const node=(id,type='shape',parentId)=>({id,type,parentId,selected:false,position:{x:30,y:40},width:120,height:80,data:{rotation:0,label:id,zIndex:0,visible:true,locked:false}});
const near=(a,b)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-7,`${a} != ${b}`));};
const fixture=()=>fitGroupBounds([node('outer','group'),node('inner','group','outer'),{...node('a','richText','inner'),data:{...node('a').data,rotation:37,content:'<p>Keep my document</p>'}}, {...node('b','shape','outer'),position:{x:240,y:180}}]);

test('nesting allows 10 group levels, rejects an 11th, cycles, missing parents and non-group parents',()=>{
  const chain=Array.from({length:10},(_,i)=>node(`g${i}`,'group',i?`g${i-1}`:undefined));
  assert.ok(validHierarchy([...chain,node('leaf','shape','g9')]));
  assert.equal(validHierarchy([...chain,node('extra','group','g9')]),false);
  assert.equal(validHierarchy([{...chain[0],parentId:'g9'},...chain.slice(1)]),false);
  assert.equal(validHierarchy([node('bad','shape','missing')]),false);
  assert.equal(validHierarchy([node('a'),node('b','shape','a')]),false);
});

test('nesting a transformed group preserves every descendant world matrix and recursive stacking',()=>{
  let nodes=fixture();nodes=transformSelection(nodes.map(n=>({...n,selected:n.id==='outer'})),multiply(translate(90,20),rotate(0.4)));
  nodes.push({...node('destination','group'),position:{x:-200,y:350},data:{...node('destination').data,rotation:-22,affine:[2,0,0,0.7]}});
  const before=worldMatrices(nodes),after=placeLayer(nodes,'outer',{parentId:'destination',beforeId:null}),worlds=worldMatrices(after);
  for(const n of nodes)near(worlds.get(n.id),before.get(n.id));
  assert.deepEqual(after.map(n=>n.id),['destination','outer','inner','a','b']);
  assert.equal(placeLayer(after,'destination',{parentId:'inner',beforeId:null}),after);
});

test('free stretching a rotated nested group transforms all visual corners without text reflow',()=>{
  const nodes=fixture().map(n=>({...n,selected:n.id==='outer'})),old=worldMatrices(nodes),t=[1.8,0,0,0.6,40,-20];
  const next=transformSelection(nodes,t,true,true),worlds=worldMatrices(next);
  for(const n of nodes)near(worlds.get(n.id),multiply(t,old.get(n.id)));
  assert.equal(next.find(n=>n.id==='a').width,nodes.find(n=>n.id==='a').width);
  assert.equal(next.find(n=>n.id==='a').data.content,'<p>Keep my document</p>');
  const fitted=fitGroupBounds(next),fitWorlds=worldMatrices(fitted);
  for(const n of next)near(fitWorlds.get(n.id),worlds.get(n.id));
});

test('individual and mixed selections stretch together, preserving the shared opposite anchor',()=>{
  const nodes=[{...node('a'),selected:true,data:{...node('a').data,rotation:35}}, {...node('g','group'),selected:true},node('b','richText','g')];
  const old=worldMatrices(nodes),t=[2,0,0,0.5,-100,150],next=transformSelection(nodes,t,true,true),worlds=worldMatrices(next);
  for(const n of nodes){const updated=next.find(m=>m.id===n.id);for(const [x,y]of [[0,0],[n.width,n.height]]){
    const expected=point(multiply(t,old.get(n.id)),x,y),actual=point(worlds.get(n.id),x*updated.width/n.width,y*updated.height/n.height);
    near([actual.x,actual.y],[expected.x,expected.y]);
  }}
  assert.ok(next[0].data.contentScale.x>1);
});

test('reparenting out of a stretched/rotated group preserves shear and exact visual bounds',()=>{
  let nodes=fixture().map(n=>({...n,selected:n.id==='outer'}));nodes=transformSelection(nodes,[1.7,0,0,0.5,10,20],true,true);
  const before=worldMatrices(nodes).get('a'),after=reparentNode(nodes,'a',null),updated=after.find(n=>n.id==='a');
  near(localMatrix(updated),before);
  near(Object.values(bounds(localMatrix(updated),updated.width,updated.height)),Object.values(bounds(before,updated.width,updated.height)));
});

test('selection enters exactly one container level and grouping respects depth limits',()=>{
  const nodes=fixture();assert.equal(selectionTarget(nodes,'a',null),'outer');assert.equal(selectionTarget(nodes,'a','outer'),'inner');assert.equal(selectionTarget(nodes,'a','inner'),'a');
  assert.ok(canGroup(nodes.map(n=>({...n,selected:n.parentId==='outer'}))));
  const chain=Array.from({length:10},(_,i)=>node(`g${i}`,'group',i?`g${i-1}`:undefined));
  assert.equal(canGroup([...chain,{...node('a','shape','g9'),selected:true},{...node('b','shape','g9'),selected:true}]),false);
});

test('layout resize reflows nested editors instead of scaling or shearing their content',()=>{
  const nodes=fixture().map(n=>({...n,selected:n.id==='outer'}));
  const next=transformSelection(nodes,[2,0,0,0.5,10,20],true,false);
  const oldWorlds=worldMatrices(nodes),newWorlds=worldMatrices(next);
  for(const n of nodes){
    const updated=next.find(m=>m.id===n.id);
    near(newWorlds.get(n.id).slice(0,4),oldWorlds.get(n.id).slice(0,4));
    assert.deepEqual(updated.data.contentScale,{x:1,y:1});
    assert.ok(updated.width>0 && updated.height>0);
  }
  assert.notEqual(next.find(n=>n.id==='a').width,nodes.find(n=>n.id==='a').width);
  assert.equal(next.find(n=>n.id==='a').data.content,'<p>Keep my document</p>');
});
