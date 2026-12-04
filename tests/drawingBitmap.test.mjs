import test from 'node:test';
import assert from 'node:assert/strict';
import { transformedBitmapPoint,selectionRect,fitImage } from '../src/utils/drawingBitmap.ts';

test('pixel coordinates map CSS size to bitmap pixels and clamp out-of-document input',()=>{
  assert.deepEqual(transformedBitmapPoint({x:210,y:120},{left:10,top:20},{width:400,height:200},[1,0,0,1],640,320),{x:320,y:160});
  assert.deepEqual(transformedBitmapPoint({x:-50,y:0},{left:10,top:20},{width:400,height:200},[1,0,0,1],640,320),{x:0,y:0});
});
test('marquee selection normalizes reverse drags and clips pixel extraction to the bitmap',()=>{
  assert.deepEqual(selectionRect({x:80,y:70},{x:10,y:20},100,100),{x:10,y:20,width:70,height:50});
  assert.deepEqual(selectionRect({x:-5,y:-10},{x:130,y:80},100,60),{x:0,y:0,width:100,height:60});
  assert.deepEqual(selectionRect({x:12,y:12},{x:12,y:12},100,100),{x:12,y:12,width:0,height:0});
});
test('image insertion fits and centers large images without stretching or upscaling small images',()=>{
  assert.deepEqual(fitImage(1600,800,640,360),{x:0,y:20,width:640,height:320});
  assert.deepEqual(fitImage(100,100,640,360),{x:270,y:130,width:100,height:100});
});

test('rotated and skewed drawing surfaces map pointer positions back to original bitmap pixels',async()=>{
  const {transformedBitmapPoint}=await import('../src/utils/drawingBitmap.ts');
  assert.deepEqual(transformedBitmapPoint({x:230,y:80},{left:10,top:20},{width:320,height:180},[0,2,-2,0],640,360),{x:60,y:140});
  const p=transformedBitmapPoint({x:145,y:120},{left:20,top:30},{width:640,height:360},[1,0.2,0.5,1],640,360);
  assert.ok(Math.abs(p.x-88.8888888889)<1e-8);assert.ok(Math.abs(p.y-72.2222222222)<1e-8);
});

test('copied pixels notify all mounted drawing editors and unsubscribe cleanly',async()=>{
  const {readPixelClipboard,writePixelClipboard,subscribePixelClipboard}=await import('../src/utils/drawingBitmap.ts');
  let calls=0;const unsubscribe=subscribePixelClipboard(()=>calls++);
  writePixelClipboard('data:image/png;base64,copied');assert.equal(readPixelClipboard(),'data:image/png;base64,copied');assert.equal(calls,1);
  unsubscribe();writePixelClipboard('data:image/png;base64,next');assert.equal(calls,1);
});

test('Fit never enlarges a small focused drawing and keeps padding around larger documents',async()=>{
  const {drawingView}=await import('../src/utils/drawingBitmap.ts');
  assert.deepEqual(drawingView({width:640,height:360},{width:1400,height:900},null,{x:500,y:500}),{scale:1,x:380,y:270});
  const large=drawingView({width:1920,height:1080},{width:1008,height:600},null,{x:0,y:0});
  assert.equal(large.scale,0.5);assert.equal(large.x,24);assert.equal(large.y,30);
});
test('drawing coordinates remain independent of viewport size, zoom and pan',async()=>{
  const {drawingView,drawingDocumentPoint}=await import('../src/utils/drawingBitmap.ts');
  const view=drawingView({width:1920,height:1080},{width:1000,height:600},2,{x:120,y:-30});
  assert.deepEqual(drawingDocumentPoint({x:view.x+300*2,y:view.y+200*2},view),{x:300,y:200});
});
test('expansion adds integer margins without rescaling and rejects crop, invalid and oversized requests',async()=>{
  const {canvasExpansion}=await import('../src/utils/drawingBitmap.ts');
  assert.deepEqual(canvasExpansion(640,360,1000,600,'top-left'),{x:0,y:0,width:1000,height:600});
  assert.deepEqual(canvasExpansion(640,360,1001,601,'center'),{x:180,y:120,width:1001,height:601});
  assert.deepEqual(canvasExpansion(640,360,1000,600,'bottom-right'),{x:360,y:240,width:1000,height:600});
  for(const [w,h] of [[639,360],[640,360],[1000.5,600],[NaN,600],[5000,600]])assert.throws(()=>canvasExpansion(640,360,w,h,'center'));
});
