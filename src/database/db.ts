/* 职教通 · IndexedDB 封装
 * 所有个人学习数据仅保存在用户本机浏览器中，绝不上传。
 */

export const DB_NAME = 'zhijiaotong';
export const DB_VERSION = 1;
export const DATA_SCHEMA_VERSION = 1;

export const STORE_KEYS = {
  answers: 'id',
  wrong: 'questionId',
  favorites: 'key',
  exams: 'id',
  progress: 'key',
  notes: 'id',
  plans: 'id',
  annotations: 'id',
  daily: 'date',
  settings: 'key',
  searchHistory: 'id',
} as const;

export type StoreName = keyof typeof STORE_KEYS;
export const BACKUP_STORES: StoreName[] = Object.keys(STORE_KEYS) as StoreName[];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of BACKUP_STORES) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: STORE_KEYS[name] });
          if (name === 'answers') {
            store.createIndex('at', 'at');
            store.createIndex('questionId', 'questionId');
          }
          if (name === 'notes') store.createIndex('kind', 'kind');
          if (name === 'annotations') store.createIndex('policyId', 'policyId');
          if (name === 'favorites') store.createIndex('type', 'type');
        }
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => {
        req.result.close();
        dbPromise = null;
      };
      resolve(req.result);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('事务被中止'));
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB();
  return reqToPromise(db.transaction(store, 'readonly').objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDB();
  return reqToPromise(db.transaction(store, 'readonly').objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  return txDone(tx);
}

export async function bulkPut<T>(store: StoreName, values: T[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const v of values) os.put(v);
  return txDone(tx);
}

export async function remove(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  return txDone(tx);
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).clear();
  return txDone(tx);
}

export async function count(store: StoreName): Promise<number> {
  const db = await openDB();
  return reqToPromise(db.transaction(store, 'readonly').objectStore(store).count());
}

/** 原子事务：任一步失败整体回滚，用于备份恢复 */
export async function replaceAllStores(data: Record<string, unknown[]>): Promise<void> {
  const db = await openDB();
  const names = BACKUP_STORES.filter((s) => Array.isArray(data[s]));
  const tx = db.transaction(names, 'readwrite');
  for (const name of names) {
    const os = tx.objectStore(name);
    os.clear();
    for (const row of data[name]!) os.put(row);
  }
  return txDone(tx);
}

/** 少量简单设置的同步读写（localStorage），失败时静默降级 */
export const localSettings = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(`zjt:${key}`);
      return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(`zjt:${key}`, JSON.stringify(value));
    } catch {
      /* 隐私模式下忽略 */
    }
  },
};
