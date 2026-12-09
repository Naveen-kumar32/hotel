/**
 * Browser storage for projects built in the admin tool (no server yet).
 * IndexedDB: "drafts" (editable project drafts) and "files" (uploaded images as Blobs).
 * A future backend replaces this module; the rest of the app only sees project JSON.
 */
const DB = 'elysian-builder';
let dbp = null;

function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('drafts', { keyPath: 'id' });
      req.result.createObjectStore('files', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => resolve(r?.result ?? r);
    t.onerror = () => reject(t.error);
  });
}

export const listDrafts = () => tx('drafts', 'readonly', (s) => s.getAll()).then((r) => (r || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')));
export const getDraft = (id) => tx('drafts', 'readonly', (s) => s.get(id));
export const saveDraft = (draft) => tx('drafts', 'readwrite', (s) => s.put({ ...draft, updatedAt: new Date().toISOString() }));
export const deleteDraft = async (draft) => {
  for (const f of draftFiles(draft)) await tx('files', 'readwrite', (s) => s.delete(f.id));
  return tx('drafts', 'readwrite', (s) => s.delete(draft.id));
};

export const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

/** Store an uploaded image; resolves to a file reference { id, name, w, h, type }. */
export async function putFile(file) {
  const url = URL.createObjectURL(file);
  const size = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error(`${file.name} is not a readable image`));
    img.src = url;
  });
  const ref = { id: uid('file'), name: file.name, type: file.type, ...size };
  await tx('files', 'readwrite', (s) => s.put({ ...ref, blob: file }));
  urlCache.set(ref.id, url);
  return ref;
}

const urlCache = new Map();
/** Object URL for a stored file (cached for the session). */
export async function fileUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const rec = await tx('files', 'readonly', (s) => s.get(id));
  if (!rec) return null;
  const url = URL.createObjectURL(rec.blob);
  urlCache.set(id, url);
  return url;
}
export const fileBlob = (id) => tx('files', 'readonly', (s) => s.get(id)).then((r) => r?.blob || null);

export function draftFiles(d) {
  return [d.exterior, ...(d.plates || []).map((p) => p.file), ...(d.roomTypes || []).flatMap((t) => [...(t.interiors || []), ...(t.tour || []).map((s) => s.file)]), ...(d.views || []).map((v) => v.file)].filter(Boolean);
}

/* Active project for the visitor experience (sample unless a draft is being previewed) */
const KEY = 'elysian.activeProject';
export const getActiveProject = () => sessionStorage.getItem(KEY);
export const setActiveProject = (id) => (id ? sessionStorage.setItem(KEY, id) : sessionStorage.removeItem(KEY));
