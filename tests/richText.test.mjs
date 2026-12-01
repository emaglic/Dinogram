import test from 'node:test';
import assert from 'node:assert/strict';
import { richTextAssetId, richTextAssetIds, richTextAssetSource } from '../src/storage/richTextAssets.ts';
import { exportProjectFile, importProjectFile, referencedAssetIds, validateDocument } from '../src/storage/projectArchive.ts';
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';
const document = () => ({ project:{id:'rich-project',name:'Document',mode:'dark',createdDate:'2026-12-01',lastUpdated:'2026-12-01',projectDescription:''},chart:{timestamp:1,edges:[],nodes:[{id:'notes',type:'richText',position:{x:0,y:0},width:600,height:600,data:{type:'node',label:'Notes',iconKey:'richText',zIndex:0,rotation:0,visible:true,locked:false,content:'<h2>Research</h2><table><tbody><tr><th><p>Topic</p></th><th><p>Notes</p></th></tr><tr><td><p>A</p></td><td><p>B</p></td></tr></tbody></table><p><span style="font-size: 24px; color: rgb(255, 0, 0)">Caption</span></p><img src="dinogram-asset:embedded" alt="Diagram" width="240"><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Read</p></li></ul>'}}]}});
const asset = () => ({id:'embedded',projectId:'rich-project',name:'diagram.png',mime:'image/png',kind:'image',size:4,blob:new Blob([new Uint8Array([1,2,3,4])],{type:'image/png'})});
test('stable embedded image sources distinguish project files from remote and inline images',()=>{
  assert.equal(richTextAssetSource('file-1'),'dinogram-asset:file-1');assert.equal(richTextAssetId('dinogram-asset:file-1'),'file-1');assert.equal(richTextAssetId('https://example.com/image.png'),undefined);
  assert.deepEqual(richTextAssetIds(`<IMG SRC='dinogram-asset:a'><img src=dinogram-asset:b><img src="data:image/png;base64,AAAA"><img src="https://example.com/x.png">`),['a','b']);
  assert.throws(()=>richTextAssetIds('<img src="dinogram-asset:../bad">'),/Invalid/);assert.throws(()=>richTextAssetIds('<img src="BLOB:temporary">'),/Temporary/);
});
test('document images, table structure and formatting survive project round-trip with exact original bytes',async()=>{
  const before=document();assert.deepEqual(referencedAssetIds(before),['embedded']);
  const result=await importProjectFile(await exportProjectFile(before,[asset()]));
  assert.equal(result.document.chart.nodes[0].data.content,before.chart.nodes[0].data.content);
  assert.notEqual(result.document.project.id,before.project.id);assert.equal(result.assets[0].projectId,result.document.project.id);
  assert.deepEqual(new Uint8Array(await result.assets[0].blob.arrayBuffer()),new Uint8Array([1,2,3,4]));
});
test('export and import reject missing embedded image references and invalid persistent sources',async()=>{
  await assert.rejects(exportProjectFile(document(),[]),/missing/);
  const p=document();p.chart.nodes[0].data.content='<img src="blob:expired">';assert.throws(()=>validateDocument(p),/Temporary/);
  const bytes=unzipSync(new Uint8Array(await(await exportProjectFile(document(),[asset()])).arrayBuffer()));
  const edited=JSON.parse(strFromU8(bytes['project.json']));edited.chart.nodes[0].data.content='<img src="dinogram-asset:missing">';bytes['project.json']=strToU8(JSON.stringify(edited));
  await assert.rejects(importProjectFile(new Blob([zipSync(bytes)])),/incomplete/);
});
test('embedded reference validation reads source attributes rather than quoted title text',()=>{
  assert.deepEqual(richTextAssetIds(`<img title="An example > src='dinogram-asset:wrong'" src="dinogram-asset:real">`),['real']);
  assert.deepEqual(richTextAssetIds('<img src="dinogram&#45;asset&#58;embedded">'),['embedded']);
  assert.throws(()=>richTextAssetIds('<img src="blob&#58;temporary">'),/Temporary/);
});
