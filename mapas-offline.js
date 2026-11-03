// ============================================================
// mapas-offline.js — IndexedDB + fila de sync com Firestore
// ============================================================
import { encryptData, decryptData } from './indexeddb-crypto.js';

const DB_NAME = 'mindly-offline';
const STORE = 'mapas';
const META = 'meta';

function openDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
            if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'key' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

export async function idbPutMapa(mapa) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({
            ...mapa,
            localUpdatedAt: Date.now(),
            dirty: mapa.dirty !== false
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

export async function idbGetMapa(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
    });
}

export async function idbDeleteMapa(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

export async function idbListarSujos() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve((req.result || []).filter((m) => m.dirty));
        req.onerror = () => reject(req.error);
    });
}

export async function idbListarMapas() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
    });
}

export async function resolverConflito(local, remoto) {
    const localTs = local.localUpdatedAt || 0;
    const remotoTs = remoto.updatedAt?.toMillis
        ? remoto.updatedAt.toMillis()
        : remoto.updatedAt?.seconds
          ? remoto.updatedAt.seconds * 1000
          : 0;
    if (local.dirty && localTs > remotoTs) return { usar: 'local', mapa: local };
    if (remotoTs > localTs) return { usar: 'remoto', mapa: remoto };
    return { usar: 'local', mapa: local.dirty ? local : remoto };
}

export function quandoOnline(fn) {
    window.addEventListener('online', fn);
    if (navigator.onLine) fn();
}
