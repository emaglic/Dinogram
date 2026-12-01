import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyMediaKind, fileMediaKind, selectedEmptyMedia, mediaFillPatch } from '../src/utils/mediaTarget.ts';
const frame = (type='image') => ({ id:'frame',type,parentId:'group',position:{x:12,y:34},width:333,height:222,selected:true,data:{label:'My arranged frame',rotation:37,visible:true,locked:false,[type]:{src:'',...(type==='image'?{size:'cover'}:{})}} });
const asset = (kind='image') => ({id:'asset',projectId:'project',kind,name:'photo.png',size:10,mime:kind+'/png'});

test('filling a frame changes media only and preserves its arranged geometry, group, crop and label', () => {
  const before=frame(),patch=mediaFillPatch(before,asset()),after={...before,data:{...before.data,...patch}};
  assert.deepEqual(patch,{image:{src:'',assetId:'asset',size:'cover'}});
  for(const key of ['id','position','parentId','width','height'])assert.deepEqual(after[key],before[key]);
  assert.equal(after.data.label,before.data.label);assert.equal(after.data.rotation,37);assert.equal(before.data.image.assetId,undefined);
});
test('empty detection distinguishes unfilled frames from local, online and unavailable media', () => {
  assert.equal(emptyMediaKind(frame()),'image');assert.equal(emptyMediaKind(frame('video')),'video');
  const local=frame();local.data.image.assetId='missing-file';assert.equal(emptyMediaKind(local),undefined);
  const linked=frame();linked.data.image.src='https://example.test/image.png';assert.equal(emptyMediaKind(linked),undefined);
  assert.equal(emptyMediaKind({...frame(),type:'shape'}),undefined);
});
test('keyboard fill targets exactly one selected empty frame and excludes mixed selections', () => {
  const a=frame();assert.equal(selectedEmptyMedia([a],0),a);
  assert.equal(selectedEmptyMedia([a],1),undefined);
  assert.equal(selectedEmptyMedia([a,{...frame('video'),id:'other'}],0),undefined);
  assert.equal(selectedEmptyMedia([{...a,selected:false}],0),undefined);
});
test('locked, hidden, deleted and mismatched targets cannot be filled', () => {
  const locked=frame();locked.data.locked=true;assert.throws(()=>mediaFillPatch(locked,asset()),/Unlock/);
  const hidden=frame();hidden.data.visible=false;assert.throws(()=>mediaFillPatch(hidden,asset()),/show/);
  assert.throws(()=>mediaFillPatch(undefined,asset()),/no longer/);
  assert.throws(()=>mediaFillPatch(frame('video'),asset()),/video file/);
});
test('existing content is only changed by explicit replacement', () => {
  const node=frame();node.data.image.assetId='old';assert.throws(()=>mediaFillPatch(node,asset()),/Replace/);
  assert.deepEqual(mediaFillPatch(node,asset(),true),{image:{src:'',assetId:'asset',size:'cover'}});
});
test('file routing uses MIME types and only falls back to extensions when MIME is absent', () => {
  assert.equal(fileMediaKind({type:'image/png',name:'photo'}),'image');
  assert.equal(fileMediaKind({type:'video/webm',name:'clip'}),'video');
  assert.equal(fileMediaKind({type:'',name:'clip.MP4'}),'video');
  assert.equal(fileMediaKind({type:'text/html',name:'fake.png'}),undefined);
  assert.equal(fileMediaKind({type:'application/pdf',name:'notes.pdf'}),undefined);
});
