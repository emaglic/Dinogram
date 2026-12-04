import test from 'node:test';
import assert from 'node:assert/strict';
import { assetEntries,assetEntryKey,assetEntryType,canPlaceAsset,filterAssets,readAssetDrag } from '../src/utils/assetBrowser.ts';
const document={id:'same-id',name:'Research notes',kind:'richText',content:'Draft',defaults:{width:640,height:360,data:{}}};
const code={...document,id:'code',name:'Example script',kind:'code',language:'javascript'};
const photo={id:'same-id',projectId:'project',name:'Architecture.png',kind:'image',mime:'image/png',size:20};
const attachment={...photo,id:'file',kind:'attachment',name:'Source.pdf'};

test('asset browser keeps shared documents and binary files distinct and filters by type/name',()=>{
  const entries=assetEntries([document,code],[photo,attachment]);
  assert.deepEqual(entries.map(assetEntryKey),['file:same-id','content:code','content:same-id','file:file']);
  assert.deepEqual(filterAssets(entries,' research ','all').map(assetEntryType),['Rich text']);
  assert.equal(filterAssets(entries,'','documents').length,2);assert.equal(filterAssets(entries,'','media').length,1);assert.equal(filterAssets(entries,'','files').length,1);
  assert.equal(filterAssets(entries,'code','documents')[0].asset.id,'code');
  assert.equal(filterAssets(entries,'missing','all').length,0);
  assert.equal(canPlaceAsset(entries.find(entry=>entry.asset.kind==='attachment')),false);
  assert.ok(entries.filter(entry=>entry.asset.kind!=='attachment').every(canPlaceAsset));
});

test('media filters include retained links without treating them as imported files',()=>{
  const entries=assetEntries([{...document,id:'link',name:'Reference video',kind:'video',content:'https://example.com/video'}],[photo]);
  assert.deepEqual(filterAssets(entries,'','media').map(assetEntryType),['Image','Video link']);
  assert.equal(filterAssets(entries,'','files').length,0);
});

test('asset drops accept only live-project identity references and reject malformed/cross-project payloads',()=>{
  assert.deepEqual(readAssetDrag(JSON.stringify({projectId:'project',source:'content',id:'document',content:'ignored'}),'project'),{source:'content',id:'document'});
  assert.deepEqual(readAssetDrag(JSON.stringify({projectId:'project',source:'file',id:'image'}),'project'),{source:'file',id:'image'});
  for(const value of ['broken','null','[]','{}',JSON.stringify({projectId:'other',source:'content',id:'document'}),JSON.stringify({projectId:'project',source:'remote',id:'image'}),JSON.stringify({projectId:'project',source:'file',id:''}),JSON.stringify({projectId:'project',source:'file',id:'x'.repeat(257)})])assert.equal(readAssetDrag(value,'project'),null);
  assert.equal(readAssetDrag(JSON.stringify({projectId:'',source:'file',id:'image'}),''),null);
});
