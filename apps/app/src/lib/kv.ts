/**
 * A small persistent key-value store for the offline read cache. On the web it uses IndexedDB,
 * which holds far more than localStorage and does not block the page.
 */
const DB = 'almodeer';
const STORE = 'kv';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const kv = {
  available: typeof indexedDB !== 'undefined',
  getItem: (key: string) => run<string | undefined>('readonly', (s) => s.get(key) as IDBRequest<string | undefined>).then((v) => v ?? null),
  setItem: (key: string, value: string) => run('readwrite', (s) => s.put(value, key)).then(() => undefined),
  removeItem: (key: string) => run('readwrite', (s) => s.delete(key)).then(() => undefined),
  clear: () => run('readwrite', (s) => s.clear()).then(() => undefined),
};
