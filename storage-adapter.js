// ============================================================
// storage-adapter.js — Mindly Unified Storage Adapter
// Exporta a classe StorageAdapter compatível com ES Modules e scripts clássicos
// ============================================================

export class StorageAdapter {
    constructor(options = {}) {
        this.prefix = options.prefix || 'mindly_';
    }

    async getItem(key, defaultValue = null) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null || raw === undefined) return defaultValue;
            return JSON.parse(raw);
        } catch (_) {
            return defaultValue;
        }
    }

    async setItem(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.warn('[StorageAdapter] Falha ao gravar no localStorage:', e);
            return false;
        }
    }

    async removeItem(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (_) {
            return false;
        }
    }

    async clear() {
        try {
            localStorage.clear();
            return true;
        } catch (_) {
            return false;
        }
    }
}

if (typeof window !== 'undefined') {
    window.StorageAdapter = StorageAdapter;
}
