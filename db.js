// 휴대폰 브라우저 안의 저장소(IndexedDB). 점검 기록과 사진은 여기에만 있고, 어디로도 보내지 않는다.
const DB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    const rq = indexedDB.open("store-check", 1);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains("inspections")) db.createObjectStore("inspections", { keyPath: "id" });
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
    };
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => no(rq.error);
  }));
  const tx = async (store, mode, fn) => {
    const db = await open();
    return new Promise((ok, no) => {
      const t = db.transaction(store, mode), s = t.objectStore(store);
      const r = fn(s);
      t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
      t.onerror = () => no(t.error); t.onabort = () => no(t.error);
    });
  };
  return {
    all: () => tx("inspections", "readonly", (s) => s.getAll()),
    put: (rec) => tx("inspections", "readwrite", (s) => s.put(rec)),
    putMany: (recs) => tx("inspections", "readwrite", (s) => { recs.forEach((r) => s.put(r)); }),
    del: (id) => tx("inspections", "readwrite", (s) => s.delete(id)),
    delMany: (ids) => tx("inspections", "readwrite", (s) => { ids.forEach((id) => s.delete(id)); }),
    get: (k) => tx("kv", "readonly", (s) => s.get(k)),
    set: (k, v) => tx("kv", "readwrite", (s) => s.put(v, k)),
    unset: (k) => tx("kv", "readwrite", (s) => s.delete(k)),
  };
})();
