import test from 'node:test';
import assert from 'node:assert/strict';
import { readMediaClipboard } from '../src/storage/mediaClipboard.ts';
const item=(types,bytes='original bytes')=>({types,getType:async type=>new Blob([bytes],{type})});

test('image clipboard import chooses one image representation and preserves its bytes', async()=>{
  const files=await readMediaClipboard('image',async()=>[item(['text/html','image/png','image/jpeg'])]);
  assert.equal(files.length,1);assert.equal(files[0].type,'image/png');assert.equal(await files[0].text(),'original bytes');
});
test('video clipboard import works when the browser actually exposes supported video bytes', async()=>{
  const [file]=await readMediaClipboard('video',async()=>[item(['video/webm'])]);
  assert.equal(file.name,'Pasted video.webm');assert.equal(file.type,'video/webm');assert.equal(await file.text(),'original bytes');
});
test('text-only/video-link clipboard contents offer a real file or keyboard-paste fallback', async()=>{
  await assert.rejects(readMediaClipboard('video',async()=>[item(['text/plain'])]),/Copy one video.*Ctrl\+V/);
});
test('permission denial and failed media reads explain keyboard and Add button alternatives', async()=>{
  await assert.rejects(readMediaClipboard('image',async()=>{throw new Error('denied')}),/not allowed.*Add Image/);
  await assert.rejects(readMediaClipboard('video',async()=>[{types:['video/webm'],getType:async()=>{throw new Error('unsupported')}}]),/could not provide.*Add Video/);
});
test('multiple clipboard images cannot silently fill a single frame', async()=>{
  await assert.rejects(readMediaClipboard('image',async()=>[item(['image/png']),item(['image/png'])]),/Copy one image/);
});
