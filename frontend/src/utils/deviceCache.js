const DB_NAME = 'soham_gifting_cache_v1';
const STORE_NAME = 'products_data';
const IMAGE_CACHE_NAME = 'soham-images-v1';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let dbPromise = null;

function openDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function getCachedData(key) {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || Date.now() - rec.ts > CACHE_TTL_MS) {
          resolve(null);
          return;
        }
        resolve(rec.value);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setCachedData(key, value) {
  const db = await openDB();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ key, value, ts: Date.now() });
  } catch {
    // Gracefully ignore QuotaExceededError
  }
}

export async function warmImageCache(urls = []) {
  if (typeof caches === 'undefined' || !urls.length) return;
  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const valid = urls.filter((u) => typeof u === 'string' && u.startsWith('https://'));
    await Promise.allSettled(
      valid.map(async (url) => {
        const match = await cache.match(url);
        if (!match) {
          await cache.add(url);
        }
      })
    );
  } catch {
    // Gracefully ignore Cache API / quota errors
  }
}
