import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSidebarWorkspace, normalizeSidebarWorkspace, toggleSidebarTab } from '../src/utils/sidebarLayout.ts';

test('sidebar defaults separate navigation from properties with independent fresh arrays', () => {
  const a = defaultSidebarWorkspace(), b = defaultSidebarWorkspace();
  assert.deepEqual(a.left, {tabs:['layers','assets'],active:'layers',expanded:true});
  assert.deepEqual(a.right, {tabs:['properties','settings'],active:'properties',expanded:true});
  a.left.tabs.pop();
  assert.equal(b.left.tabs.length, 2);
});
test('stored layout rejects unknown tabs, duplicates and stale active values while preserving empty or hidden sidebars', () => {
  const saved = normalizeSidebarWorkspace({left:{tabs:['assets','assets','bad'],active:'bad',expanded:false},right:{tabs:[],active:'properties'}});
  assert.deepEqual(saved.left, {tabs:['assets'],active:'assets',expanded:false});
  assert.deepEqual(saved.right, {tabs:[],active:null,expanded:true});
  assert.deepEqual(normalizeSidebarWorkspace(null), defaultSidebarWorkspace());
  assert.deepEqual(normalizeSidebarWorkspace({left:{expanded:'no'}}), defaultSidebarWorkspace());
});
test('tab removal falls back predictably, supports zero tabs, and never changes sidebar visibility or the other side', () => {
  const workspace = defaultSidebarWorkspace();
  let left = toggleSidebarTab({...workspace.left,expanded:false}, 'layers');
  assert.equal(left.active,'assets');
  left = toggleSidebarTab(left,'assets');
  assert.deepEqual(left,{tabs:[],active:null,expanded:false});
  left = toggleSidebarTab(left,'properties');
  assert.equal(left.active,'properties');
  assert.equal(left.expanded,false);
  assert.deepEqual(workspace.right,defaultSidebarWorkspace().right);
  assert.deepEqual(normalizeSidebarWorkspace(JSON.parse(JSON.stringify({left,right:workspace.right}))).left,left);
});
