import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMediaLink } from '../src/utils/mediaSource.ts';
import { mediaStatusKey,readMediaStatus,reportMediaStatus,retryMediaStatus,subscribeMediaStatus } from '../src/utils/mediaStatus.ts';

test('explicit link application accepts web URLs and rejects incomplete or non-web inputs',()=>{
  for(const url of ['https://example.com/image.png',' http://example.com/movie.webm ','https://www.youtube.com/watch?v=test'])assert.equal(validateMediaLink(url),null);
  for(const url of ['', 'example.com/image.png','https://','javascript:alert(1)','file:///tmp/image.png'])assert.ok(validateMediaLink(url));
});
test('media feedback isolates projects, placements and sources; retry resets failure and stale events cannot affect a new source',()=>{
  const a=mediaStatusKey('project','node','https://example.com/a.png','file'),b=mediaStatusKey('project','node','https://example.com/b.png','file');
  assert.notEqual(a,b);assert.notEqual(a,mediaStatusKey('other','node','https://example.com/a.png','file'));
  let calls=0;const unsubscribe=subscribeMediaStatus(a,()=>calls++);
  assert.equal(readMediaStatus(a,true).state,'loading');
  reportMediaStatus(a,'error','Unavailable');assert.equal(readMediaStatus(a,true).error,'Unavailable');
  retryMediaStatus(a);assert.deepEqual(readMediaStatus(a,true),{state:'loading',error:'',attempt:1});
  reportMediaStatus(a,'ready');assert.equal(readMediaStatus(a,true).state,'ready');assert.equal(readMediaStatus(b,true).state,'loading');
  assert.equal(calls,3);unsubscribe();reportMediaStatus(a,'error','Late error');assert.equal(readMediaStatus(a,true).state,'loading');
  assert.equal(readMediaStatus(b,false).state,'empty');
});
