import { packContentChart } from "./contentLibrary.ts";
import { FORMAT_VERSION, MAX_ASSETS, MAX_FILE_BYTES, MAX_PROJECT_BYTES, assertSize, assetKey, type AssetInfo, type ProjectDocument, type StoredAsset, type StoredProject } from "./types.ts";

export const DATABASE_NAME = "dinogram-projects";
let database: Promise<IDBDatabase> | undefined;
export function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("projects", { keyPath: "id" });
      request.result.createObjectStore("assets", { keyPath: ["projectId", "id"] }).createIndex("projectId", "projectId");
    };
    request.onerror = () => { database = undefined; reject(request.error); };
    request.onblocked = () => { database = undefined; reject(new Error("Close other Dinogram tabs to finish opening storage.")); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); database = undefined; };
      resolve(db);
    };
  });
  return database;
}
const result = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
function committed(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("The storage operation was canceled."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Browser storage could not be updated."));
  });
}
const info = ({ blob, ...metadata }: StoredAsset): AssetInfo => { void blob; return metadata; };

export async function listProjects() {
  const db = await openDatabase();
  const tx = db.transaction("projects");
  const rows = await result<StoredProject[]>(tx.objectStore("projects").getAll());
  return rows.map(row => row.project).sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
}
export async function getProject(id: string): Promise<StoredProject> {
  const db = await openDatabase();
  const row = await result<StoredProject | undefined>(db.transaction("projects").objectStore("projects").get(id));
  if (!row) throw new Error("This project is no longer in browser storage.");
  return row;
}
export async function createProject(document: ProjectDocument, assets: StoredAsset[] = []): Promise<StoredProject> {
  const db = await openDatabase();
  const tx = db.transaction(["projects", "assets"], "readwrite");
  const done = committed(tx);
  const stored = { ...document, chart:packContentChart(document.chart), id: document.project.id, version: FORMAT_VERSION, revision: 1 };
  tx.objectStore("projects").add(stored);
  for (const asset of assets) tx.objectStore("assets").add(asset);
  await done;
  return stored;
}
export async function saveProject(document: ProjectDocument, revision: number): Promise<number> {
  const db = await openDatabase();
  const tx = db.transaction("projects", "readwrite");
  const done = committed(tx);
  let failure: Error | undefined;
  const store = tx.objectStore("projects");
  const request = store.get(document.project.id);
  request.onsuccess = () => {
    const previous = request.result as StoredProject | undefined;
    if (!previous || previous.revision !== revision) {
      failure = new Error(previous ? "This project changed in another tab. Export your work before reopening it." : "This project was deleted. Export your work to keep a copy.");
      tx.abort(); return;
    }
    try {
      store.put({ ...document, chart:packContentChart(document.chart), project: { ...document.project, lastUpdated: new Date().toISOString() }, id: document.project.id, version: FORMAT_VERSION, revision: revision + 1 });
    } catch (error) {
      failure = error instanceof Error ? error : new Error("Browser storage could not be updated.");
      tx.abort();
    }
  };
  try { await done; } catch (error) { throw failure ?? error; }
  return revision + 1;
}
export async function deleteProject(id: string) {
  const db = await openDatabase();
  const tx = db.transaction(["projects", "assets"], "readwrite");
  const done = committed(tx);
  tx.objectStore("projects").delete(id);
  const cursor = tx.objectStore("assets").index("projectId").openCursor(id);
  cursor.onsuccess = () => { const entry = cursor.result; if (entry) { entry.delete(); entry.continue(); } };
  await done;
}
export async function getAssets(projectId: string): Promise<StoredAsset[]> {
  const db = await openDatabase();
  return result(db.transaction("assets").objectStore("assets").index("projectId").getAll(projectId));
}
export async function listAssets(projectId: string) { return (await getAssets(projectId)).map(info); }
export async function getAsset(projectId: string, id: string): Promise<StoredAsset> {
  const db = await openDatabase();
  const asset = await result<StoredAsset | undefined>(db.transaction("assets").objectStore("assets").get(assetKey(projectId, id)));
  if (!asset) throw new Error("This file is missing from the project.");
  return asset;
}
export async function addAssets(projectId: string, assets: StoredAsset[]) {
  const db = await openDatabase();
  const tx = db.transaction(["projects", "assets"], "readwrite");
  const done = committed(tx);
  let failure: unknown;
  const project = tx.objectStore("projects").get(projectId);
  project.onsuccess = () => {
    if (!project.result) { failure = new Error("Open a local project before adding files."); tx.abort(); return; }
    const existing = tx.objectStore("assets").index("projectId").getAll(projectId);
    existing.onsuccess = () => {
      try {
        const rows = existing.result as StoredAsset[];
        if (rows.length + assets.length > MAX_ASSETS) throw new Error("A project can contain up to 1,000 files.");
        assertSize(rows.reduce((n, a) => n + a.size, 0) + assets.reduce((n, a) => n + a.size, 0), MAX_PROJECT_BYTES, "Project files exceed the 250 MB project limit.");
        for (const asset of assets) {
          if (asset.projectId !== projectId || asset.blob.size !== asset.size) throw new Error("Invalid file metadata.");
          assertSize(asset.size, MAX_FILE_BYTES, "Each file must be 100 MB or smaller.");
          tx.objectStore("assets").add(asset);
        }
      } catch (error) { failure = error; tx.abort(); }
    };
  };
  try { await done; } catch (error) { throw failure ?? error; }
}
