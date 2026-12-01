import test from 'node:test';
import assert from 'node:assert/strict';
import { indexedDB, IDBObjectStore } from 'fake-indexeddb';
import { createProject, getProject, saveProject, listProjects, addAssets, getAssets, getAsset, deleteProject } from '../src/storage/repository.ts';
globalThis.indexedDB = indexedDB;
const doc = id => ({ project: { id, name: id, mode: 'dark', createdDate: '2026-12-01', lastUpdated: '2026-12-01', projectDescription: '' }, chart: { nodes: [], edges: [], timestamp: 1 } });
const asset = (projectId, id = 'file') => ({ projectId, id, name: 'test.txt', mime: 'text/plain', size: 3, kind: 'attachment', blob: new Blob(['abc']) });

test('project and asset creation commits together, and duplicate import rolls back completely', async () => {
  const document = doc('atomic');
  await assert.rejects(createProject(document, [asset('atomic'), asset('atomic')]));
  await assert.rejects(getProject('atomic'));
  assert.deepEqual(await getAssets('atomic'), []);
  const created = await createProject(document, [asset('atomic')]);
  assert.equal(created.revision, 1);
  assert.equal((await getProject('atomic')).project.name, 'atomic');
  assert.equal(await (await getAsset('atomic', 'file')).blob.text(), 'abc');
});

test('saves increment revisions and reject stale-tab writes without overwriting newer work', async () => {
  await createProject(doc('revision'));
  const first = doc('revision'); first.project.name = 'Latest';
  assert.equal(await saveProject(first, 1), 2);
  const stale = doc('revision'); stale.project.name = 'Stale';
  await assert.rejects(saveProject(stale, 1), /another tab/);
  assert.equal((await getProject('revision')).project.name, 'Latest');
  await deleteProject('revision');
  await assert.rejects(saveProject(first, 2), /deleted/);
});

test('asset batches are isolated and failed additions do not leave partial files', async () => {
  await createProject(doc('assets-a'));
  await createProject(doc('assets-b'));
  await addAssets('assets-a', [asset('assets-a')]);
  await assert.rejects(addAssets('assets-a', [asset('assets-a', 'new'), asset('assets-a')]));
  assert.deepEqual((await getAssets('assets-a')).map(a => a.id), ['file']);
  await assert.rejects(getAsset('assets-b', 'file'));
  await assert.rejects(addAssets('missing', [asset('missing')]));
  assert.deepEqual(await getAssets('missing'), []);
});

test('deleting a project removes its files and retains unrelated projects and assets', async () => {
  await createProject(doc('delete-a'), [asset('delete-a')]);
  await createProject(doc('delete-b'), [asset('delete-b')]);
  await deleteProject('delete-a');
  assert.deepEqual(await getAssets('delete-a'), []);
  assert.ok((await listProjects()).some(p => p.id === 'delete-b'));
  assert.equal(await (await getAsset('delete-b', 'file')).blob.text(), 'abc');
});

test('a synchronous storage failure rejects the save and retains the previous revision for retry', async () => {
  await createProject(doc('quota'));
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () { throw new DOMException('Disk full', 'QuotaExceededError'); };
  try { await assert.rejects(saveProject(doc('quota'), 1), /Disk full/); }
  finally { IDBObjectStore.prototype.put = original; }
  assert.equal((await getProject('quota')).revision, 1);
  assert.equal(await saveProject(doc('quota'), 1), 2);
});
