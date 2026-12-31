import type { ProjectArchiveAssets, ProjectData } from "./index.js";

export interface StoredProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  createdAt: number;
  mode: string;
  particleCount: number;
  thumbnailDataUrl?: string;
}

export interface StoredProjectRecord {
  meta: StoredProjectMeta;
  project: ProjectData;
  sourceImageBlob?: Blob;
  depthMapBlob?: Blob;
}

const DB_NAME = "pxl3d-studio-db";
const DB_VERSION = 1;
const STORE_META = "projects_meta";
const STORE_DATA = "projects_data";
const STORE_ASSETS = "projects_assets";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_DATA)) {
        db.createObjectStore(STORE_DATA, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        db.createObjectStore(STORE_ASSETS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

export async function listProjects(): Promise<StoredProjectMeta[]> {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, "readonly");
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredProjectMeta[]) ?? [];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function saveProjectToDB(
  project: ProjectData,
  options?: {
    thumbnailDataUrl?: string;
    sourceImageBlob?: Blob;
    depthMapBlob?: Blob;
  },
): Promise<StoredProjectMeta> {
  const db = await openDB();
  const now = Date.now();
  try {
    const existing = await new Promise<StoredProjectMeta | undefined>((resolve) => {
      const tx = db.transaction(STORE_META, "readonly");
      const req = tx.objectStore(STORE_META).get(project.id);
      req.onsuccess = () => resolve(req.result as StoredProjectMeta | undefined);
      req.onerror = () => resolve(undefined);
    });

    const meta: StoredProjectMeta = {
      id: project.id,
      name: project.name,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      mode: project.generation.mode,
      particleCount: project.generation.particleCount,
      thumbnailDataUrl: options?.thumbnailDataUrl ?? existing?.thumbnailDataUrl,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_DATA, STORE_ASSETS], "readwrite");
      tx.objectStore(STORE_META).put(meta);
      tx.objectStore(STORE_DATA).put({ id: project.id, project });
      if (options?.sourceImageBlob || options?.depthMapBlob) {
        tx.objectStore(STORE_ASSETS).put({
          id: project.id,
          sourceImageBlob: options.sourceImageBlob,
          depthMapBlob: options.depthMapBlob,
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save project."));
    });
    return meta;
  } finally {
    db.close();
  }
}

export async function loadProjectFromDB(id: string): Promise<StoredProjectRecord | null> {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_DATA, STORE_ASSETS], "readonly");
      let meta: StoredProjectMeta | undefined;
      let data: { id: string; project: ProjectData } | undefined;
      let assets: { id: string; sourceImageBlob?: Blob; depthMapBlob?: Blob } | undefined;

      tx.objectStore(STORE_META).get(id).onsuccess = (e) => {
        meta = (e.target as IDBRequest).result;
      };
      tx.objectStore(STORE_DATA).get(id).onsuccess = (e) => {
        data = (e.target as IDBRequest).result;
      };
      tx.objectStore(STORE_ASSETS).get(id).onsuccess = (e) => {
        assets = (e.target as IDBRequest).result;
      };
      tx.oncomplete = () => {
        if (!meta || !data) {
          resolve(null);
          return;
        }
        resolve({
          meta,
          project: data.project,
          sourceImageBlob: assets?.sourceImageBlob,
          depthMapBlob: assets?.depthMapBlob,
        });
      };
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_DATA, STORE_ASSETS], "readwrite");
      tx.objectStore(STORE_META).delete(id);
      tx.objectStore(STORE_DATA).delete(id);
      tx.objectStore(STORE_ASSETS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function clearAllLocalProjects(): Promise<void> {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_DATA, STORE_ASSETS], "readwrite");
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_DATA).clear();
      tx.objectStore(STORE_ASSETS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    const est = await navigator.storage.estimate();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
  }
  return null;
}

export function archiveAssetsToBlobs(assets: ProjectArchiveAssets): {
  sourceImageBlob?: Blob;
  depthMapBlob?: Blob;
} {
  return {
    sourceImageBlob: assets.sourceImageBytes
      ? new Blob([new Uint8Array(assets.sourceImageBytes)], {
          type: `image/${assets.sourceImageExt === "jpg" ? "jpeg" : assets.sourceImageExt || "png"}`,
        })
      : undefined,
    depthMapBlob: assets.depthMapBytes
      ? new Blob([new Uint8Array(assets.depthMapBytes)], { type: "image/png" })
      : undefined,
  };
}
