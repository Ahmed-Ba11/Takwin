// كتاباتي: every text, saved on this device (IndexedDB, falling back to localStorage).
// Storage sits behind createStore(backend), so a server can replace it later.
import { cleanDoc, isEmptyDoc } from "./doc.js";
import { fromLegacy } from "./plain.js";

const DB = "takween-library";
const STORE = "docs";
const LS_KEY = "takween-library-ls";

export function memoryBackend(seed = []) {
  const m = new Map(seed.map((x) => [x.id, x]));
  return {
    all: async () => [...m.values()].map((x) => structuredClone(x)),
    put: async (x) => void m.set(x.id, structuredClone(x)),
    remove: async (id) => void m.delete(id),
  };
}
function localBackend() {
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY)) || [];
    } catch {
      return [];
    }
  };
  const write = (x) => localStorage.setItem(LS_KEY, JSON.stringify(x));
  return {
    all: async () => read(),
    put: async (x) => write([...read().filter((y) => y.id !== x.id), x]),
    remove: async (id) => write(read().filter((y) => y.id !== id)),
  };
}
function idbBackend() {
  let db;
  const open = () =>
    (db ??= new Promise((ok, fail) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => {
        req.result.onclose = req.result.onversionchange = () => (req.result.close(), (db = null));
        ok(req.result);
      };
      req.onerror = () => ((db = null), fail(req.error));
    }));
  const run = async (mode, fn) => {
    const d = await open();
    return new Promise((ok, fail) => {
      const tx = d.transaction(STORE, mode);
      const out = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(out.result);
      tx.onerror = tx.onabort = () => fail(tx.error);
    });
  };
  return {
    all: () => run("readonly", (s) => s.getAll()),
    put: (x) => run("readwrite", (s) => s.put(x)),
    remove: (id) => run("readwrite", (s) => s.delete(id)),
  };
}
export async function autoBackend() {
  try {
    const b = idbBackend();
    await b.all();
    return b;
  } catch {
    return localBackend();
  }
}

export const newId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Any saved shape, old or new, becomes a current item. */
export function toItem(raw) {
  if (!raw || typeof raw !== "object" || !raw.id) return null;
  const createdAt = Number(raw.createdAt) || Date.now();
  const doc = Array.isArray(raw.blocks) ? cleanDoc(raw) : fromLegacy(raw);
  return { id: String(raw.id), v: 6, ...doc, createdAt, updatedAt: Number(raw.updatedAt) || createdAt };
}

export function createStore(backendPromise, clock = Date.now) {
  const items = new Map();
  const listeners = new Set();
  let snapshot = [];
  const emit = () => {
    snapshot = [...items.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    listeners.forEach((f) => f());
  };
  const backend = async () => backendPromise;
  let ready;
  const init = () =>
    (ready ??= (async () => {
      for (const raw of await (await backend()).all()) {
        const it = toItem(raw);
        if (it) items.set(it.id, it);
      }
      emit();
    })());
  const put = async (it) => {
    items.set(it.id, it);
    emit();
    await (await backend()).put(it);
    return it;
  };
  return {
    init,
    subscribe: (f) => (listeners.add(f), () => listeners.delete(f)),
    list: () => snapshot,
    get: (id) => items.get(id) || null,
    async create(doc, times = {}) {
      await init();
      const now = clock();
      return put({ id: newId(), v: 6, ...cleanDoc(doc), createdAt: now, updatedAt: now, ...times });
    },
    async save(id, doc) {
      await init();
      const old = items.get(id);
      if (!old) return null;
      return put({ ...old, ...cleanDoc(doc), updatedAt: clock() });
    },
    /** Returns the removed item, so the caller can offer undo with restore(). */
    async remove(id) {
      await init();
      const it = items.get(id);
      if (!it) return null;
      items.delete(id);
      emit();
      await (await backend()).remove(id);
      return it;
    },
    restore: put,
    async duplicate(id) {
      const it = items.get(id);
      return it && this.create({ ...it, title: it.title.length ? [...it.title, { t: " (نسخة)" }] : [] });
    },
    /** A page opened and left untouched is not a text. */
    async dropEmpty(keep) {
      await init();
      for (const it of [...items.values()]) if (it.id !== keep && isEmptyDoc(it)) await this.remove(it.id);
    },
    exportAll: () => JSON.stringify({ app: "takween", version: 2, exportedAt: clock(), items: snapshot }),
    /** Merges by id. A newer text already here is never overwritten. */
    async importAll(json) {
      await init();
      let data;
      try {
        data = JSON.parse(json);
      } catch {}
      if (data?.app !== "takween" || !Array.isArray(data.items)) throw new Error("هذا الملف ليس نسخة احتياطية من تكوين");
      const r = { added: 0, updated: 0, skipped: 0 };
      for (const raw of data.items) {
        const it = toItem(raw);
        if (!it) continue;
        const have = items.get(it.id);
        if (have && have.updatedAt >= it.updatedAt) r.skipped++;
        else {
          await put(it);
          have ? r.updated++ : r.added++;
        }
      }
      return r;
    },
  };
}

/** The unsaved draft of version 5 lived in localStorage; bring it in once. */
export async function importOldDraft(store, storage = localStorage) {
  if (storage.getItem("takween-v6")) return;
  await store.init();
  for (const key of ["takween-v5", "takween-v5-prev"]) {
    try {
      const o = JSON.parse(storage.getItem(key));
      if (o && !o.example && !o.libId && (String(o.source || "").trim() || String(o.title || "").trim())) await store.create(fromLegacy(o));
    } catch {}
  }
  storage.setItem("takween-v6", "1");
}
