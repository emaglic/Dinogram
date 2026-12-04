import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';
import { exportProjectFile, importProjectFile, validateDocument } from '../src/storage/projectArchive.ts';
const stroke = { color: '#000', width: 0, opacity: 100 };
const node = (id,type,data) => ({ id,type,selected:false,position:{x:13,y:27},width:200,height:100,data:{ type:'node',label:id,iconKey:type==='image'?'image':'richText',zIndex:0,rotation:0,visible:true,locked:false,...data } });
const document = () => ({ project: { id:'original',name:'Portable',mode:'dark',createdDate:'2026-12-01',lastUpdated:'2026-12-01',projectDescription:'' }, chart: { timestamp:1,nodes:[node('img','image',{image:{src:'',assetId:'photo',size:'contain'},stroke}),node('rich','richText',{content:'<p>Notes</p><img src="data:image/png;base64,AAAA">'}),node('draw','drawing',{drawing:{base64:'data:image/png;base64,AAAA'},stroke})], edges:[] } });
const assets = () => [{id:'photo',projectId:'original',name:'photo.png',mime:'image/png',kind:'image',size:4,width:1,height:1,blob:new Blob([new Uint8Array([1,2,3,4])],{type:'image/png'})},{id:'unused',projectId:'original',name:'notes.txt',mime:'text/plain',kind:'attachment',size:5,blob:new Blob(['hello'])}];
async function mutate(fn){const bytes=unzipSync(new Uint8Array(await(await exportProjectFile(document(),assets())).arrayBuffer()));fn(bytes);return new Blob([zipSync(bytes)]);}

test('portable archive restores exact bytes, placements, drawing/HTML content and unused assets as a new project', async () => {
  const before=document(),file=await exportProjectFile(before,assets());
  const restored=await importProjectFile(file);
  assert.notEqual(restored.document.project.id,before.project.id);
  assert.equal(restored.document.project.name,'Portable (imported)');
  assert.deepEqual(restored.document.chart.nodes.map(n=>({id:n.id,position:n.position,data:n.data})),before.chart.nodes.map(n=>({id:n.id,position:n.position,data:n.data})));
  assert.deepEqual(new Uint8Array(await restored.assets[0].blob.arrayBuffer()),new Uint8Array([1,2,3,4]));
  assert.equal(await restored.assets[1].blob.text(),'hello');
  assert.ok(restored.assets.every(a=>a.projectId===restored.document.project.id));
});

test('export refuses missing media instead of producing an incomplete backup', async () => {
  await assert.rejects(exportProjectFile(document(),[]),/missing/);
});

test('import rejects damaged/missing assets, undeclared files, unsafe paths and unsupported versions', async () => {
  for(const change of [
    files=>{files['assets/photo'][0]=99},
    files=>{delete files['assets/photo']},
    files=>{files['assets/unlisted']=strToU8('x')},
    files=>{files['../outside']=strToU8('x')},
    files=>{const m=JSON.parse(strFromU8(files['manifest.json']));m.version=99;files['manifest.json']=strToU8(JSON.stringify(m))},
    files=>{const p=JSON.parse(strFromU8(files['project.json']));p.chart.nodes[0].width=-1;files['project.json']=strToU8(JSON.stringify(p))},
  ])await assert.rejects(importProjectFile(await mutate(change)));
});

test('validation rejects broken line references, duplicate IDs and temporary media URLs', () => {
  let p=document();p.chart.nodes.push(structuredClone(p.chart.nodes[0]));assert.throws(()=>validateDocument(p),/duplicate/);
  p=document();p.chart.nodes[0].data.image.src='blob:old-session';assert.throws(()=>validateDocument(p),/Temporary/);
  p=document();p.chart.edges=[{id:'bad',source:'img',target:'absent',data:{}}];assert.throws(()=>validateDocument(p),/endpoint/);
});

test('nested groups with affine geometry and optional backgrounds survive portable round-trip',async()=>{
  const doc=document();
  const groups=Array.from({length:10},(_,i)=>({...node(`g${i}`,'group',{}),...(i?{parentId:`g${i-1}`}:{})}));
  groups[0].data.affine=[1.5,0.2,0.1,0.7];groups[0].data.rotation=37;groups[0].data.groupBackground={color:'#336699',opacity:0.25};
  doc.chart.nodes[0].parentId='g9';doc.chart.nodes[0].data.contentScale={x:2,y:0.75};doc.chart.nodes.unshift(...groups);
  const restored=await importProjectFile(await exportProjectFile(doc,assets()));
  assert.deepEqual(restored.document.chart.nodes.map(({dragging,resizing,...n})=>n),doc.chart.nodes);
  for(const bad of [()=>{groups[0].parentId='g9'},()=>{delete groups[0].parentId;doc.chart.nodes.push({...node('too-deep','group',{}),parentId:'g9'})}]){
    bad();assert.throws(()=>validateDocument(doc),/groups|levels|cyclic/i);
  }
});

test('unplaced document assets and embedded resources round trip without repeated placement bodies',async()=>{
  const before=document();
  const defaults={width:300,height:200,data:{type:'node',label:'Draft',iconKey:'richText',zIndex:0,visible:true,locked:false,baseNodeComponent:{showHeader:true}}};
  before.chart.contentAssets=[{id:'draft',kind:'richText',name:'Unplaced research',content:'<p>Retained</p><img src="dinogram-asset:photo">',defaults}];
  const blob=await exportProjectFile(before,assets());
  const restored=await importProjectFile(blob);assert.equal(restored.document.chart.contentAssets[0].content,before.chart.contentAssets[0].content);
  assert.equal(restored.document.chart.nodes.some(n=>n.data.contentAssetId==='draft'),false);
  const rich=before.chart.nodes.find(n=>n.type==='richText');rich.data.contentAssetId='draft';rich.data.content=before.chart.contentAssets[0].content;
  const linked=await exportProjectFile(before,assets()),entries=unzipSync(new Uint8Array(await linked.arrayBuffer())),packed=JSON.parse(strFromU8(entries['project.json']));
  assert.equal(packed.chart.nodes.find(n=>n.type==='richText').data.content,'');
  const again=await importProjectFile(linked);assert.equal(again.document.chart.nodes.find(n=>n.type==='richText').data.content,before.chart.contentAssets[0].content);
  await assert.rejects(exportProjectFile(before,assets().filter(a=>a.id!=='photo')),/missing/);
});
test('import/export rejects missing document references and malformed content library entries',async()=>{
  const before=document();before.chart.nodes.find(n=>n.type==='richText').data.contentAssetId='absent';
  assert.throws(()=>validateDocument(before),/content asset/);
  before.chart.nodes.find(n=>n.type==='richText').data.contentAssetId=undefined;
  before.chart.contentAssets=[{id:'bad',kind:'code',name:'Bad code',content:'x',defaults:{width:100,height:100,data:{}}}];
  assert.throws(()=>validateDocument(before),/language/);
});

test('packed linked media uses its canonical URL instead of a dormant local fallback reference',async()=>{
  const before=document(),image=before.chart.nodes.find(n=>n.type==='image');
  image.data.image={src:'https://example.com/photo.png',assetId:'unavailable-fallback',size:'cover'};image.data.contentAssetId='link';
  before.chart.contentAssets=[{id:'link',kind:'image',name:'Online photo',content:'https://example.com/photo.png',defaults:{width:200,height:100,data:{stroke}}}];
  const restored=await importProjectFile(await exportProjectFile(before,[]));
  assert.equal(restored.document.chart.nodes.find(n=>n.type==='image').data.image.src,'https://example.com/photo.png');
});

test('unplaced drawing assets and shared raster placements survive packing and portable export',async()=>{
  const {reconcileContent,packContentChart}=await import('../src/storage/contentLibrary.ts');
  const doc=document(),sync=reconcileContent(doc.chart.nodes,[]);doc.chart.nodes=sync.nodes;doc.chart.contentAssets=sync.assets;
  const drawing=sync.assets.find(a=>a.kind==='drawing');assert.ok(drawing);assert.equal(drawing.defaults.data.drawing.base64,null);
  doc.chart.contentAssets.push({...drawing,id:'unplaced-drawing',name:'Blank drawing',content:''});
  assert.equal(packContentChart(doc.chart).nodes.find(n=>n.type==='drawing').data.drawing.base64,null);
  const restored=await importProjectFile(await exportProjectFile(doc,assets()));
  assert.equal(restored.document.chart.nodes.find(n=>n.type==='drawing').data.drawing.base64,drawing.content);
  assert.equal(restored.document.chart.contentAssets.find(a=>a.id==='unplaced-drawing').content,'');
  const bad=structuredClone(doc);bad.chart.contentAssets.find(a=>a.kind==='drawing').content='blob:temporary';assert.throws(()=>validateDocument(bad),/drawing/);
});

test('shared drawing background survives export and hydrates stale placement appearance',async()=>{
  const {reconcileContent}=await import('../src/storage/contentLibrary.ts');const doc=document(),sync=reconcileContent(doc.chart.nodes,[]);
  doc.chart.nodes=sync.nodes;doc.chart.contentAssets=sync.assets;const drawing=doc.chart.contentAssets.find(a=>a.kind==='drawing');
  drawing.defaults.data.drawing={...drawing.defaults.data.drawing,backgroundColor:'#235780',displayBackgroundColor:false};
  const node=doc.chart.nodes.find(n=>n.type==='drawing');node.data.drawing={...node.data.drawing,backgroundColor:'#ffffff',displayBackgroundColor:true};
  const restored=await importProjectFile(await exportProjectFile(doc,assets()));
  assert.equal(restored.document.chart.contentAssets.find(a=>a.kind==='drawing').defaults.data.drawing.backgroundColor,'#235780');
  assert.equal(restored.document.chart.contentAssets.find(a=>a.kind==='drawing').defaults.data.drawing.displayBackgroundColor,false);
  assert.equal(restored.document.chart.nodes.find(n=>n.type==='drawing').data.drawing.backgroundColor,'#235780');
  assert.equal(restored.document.chart.nodes.find(n=>n.type==='drawing').data.drawing.displayBackgroundColor,false);
});
