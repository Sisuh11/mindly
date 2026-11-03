// ============================================================
// mapas-store.js — Firestore: mapas mentais por uid
// ============================================================

import { auth, db } from './firebase-config.js';
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    limit,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import { mapaVazio, novoId } from './mapas-tree.js';
import { idbGetMapa, idbListarMapas, idbPutMapa, idbDeleteMapa, quandoOnline, resolverConflito } from './mapas-offline.js';

const COL = 'mapas';

/**
 * Aguarda o Firebase Auth resolver o estado inicial de autenticação.
 * Evita a condição de corrida onde auth.currentUser é null antes do
 * onAuthStateChanged disparar pela primeira vez após o carregamento da página.
 * @returns {Promise<firebase.User|null>}
 */
function aguardarAuth() {
    return new Promise((resolve) => {
        if (auth.currentUser) {
            resolve(auth.currentUser);
            return;
        }
        const unsub = onAuthStateChanged(auth, (user) => {
            unsub();
            resolve(user);
        });
    });
}

async function uidAtual() {
    const user = await aguardarAuth();
    if (!user) throw new Error('Sessão expirada. Entre novamente.');
    return user.uid;
}

export async function criarMapa(parcial = {}) {
    const uid = await uidAtual();
    const base = mapaVazio(parcial.titulo || 'Novo mapa mental');
    const payload = {
        ownerUid: uid,
        titulo: base.titulo,
        nodes: parcial.nodes || base.nodes,
        isPublic: false,
        shareToken: null,
        isTemplate: false,
        workspaceId: parcial.workspaceId || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };
    const id = novoId();
    try {
        const ref = await Promise.race([
            setDoc(doc(db, COL, id), payload),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore indisponível')), 8000))
        ]);
        await idbPutMapa({ id, ...payload, dirty: false }).catch(() => {});
        return id;
    } catch (err) {
        const localPayload = {
            ...payload,
            id,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            dirty: true
        };
        await idbPutMapa(localPayload);
        console.warn('Mapa criado offline; sincronização pendente:', err);
        return id;
    }
}

export async function listarMeusMapas() {
    // Aguarda o Firebase Auth resolver antes de qualquer query ao Firestore.
    // Sem isso, auth.currentUser pode ser null durante o carregamento inicial
    // mesmo com o usuário autenticado, causando "Missing or insufficient permissions".
    const user = await aguardarAuth();
    if (!user) throw new Error('Sessão expirada. Faça login novamente.');
    const uid = user.uid;

    const locais = await idbListarMapas().catch(() => []);

    // Query principal: mapas do próprio usuário
    const consultas = [query(collection(db, COL), where('ownerUid', '==', uid))];

    // Query secundária: mapas de workspaces onde o usuário é membro
    try {
        const participacoes = await Promise.race([
            getDocs(collection(db, 'usuarios', uid, 'workspaces')).catch(() => ({ docs: [] })),
            new Promise((resolve) => setTimeout(() => resolve({ docs: [] }), 3000))
        ]);
        participacoes.docs.forEach((participacao) => {
            consultas.push(query(collection(db, COL), where('workspaceId', '==', participacao.id)));
        });
    } catch {
        /* sem workspaces ou offline */
    }

    const snapshots = await Promise.all(consultas.map((consulta) => Promise.race([
        getDocs(consulta).catch((err) => {
            // Diferencia erro de permissão de erro de rede
            if (err.code === 'permission-denied') {
                console.error('[Mapas] Erro de permissão Firestore — verifique as regras publicadas:', err.message);
                throw err; // propaga para o caller diferenciar permissão de lista vazia
            }
            console.warn('[Mapas] Consulta Firestore ignorada (offline):', err.message);
            return { docs: [] };
        }),
        new Promise((resolve) => setTimeout(() => resolve({ docs: [] }), 5000))
    ])));

    const mapas = new Map();
    locais.filter((mapa) => mapa.ownerUid === uid || mapa.dirty).forEach((mapa) => mapas.set(mapa.id, mapa));
    snapshots.forEach((snap) => snap?.docs?.forEach((d) => mapas.set(d.id, { id: d.id, ...d.data() })));
    return [...mapas.values()].sort((a, b) => {
        const dataA = a.updatedAt?.toDate?.() || new Date(a.updatedAt || 0);
        const dataB = b.updatedAt?.toDate?.() || new Date(b.updatedAt || 0);
        return dataB - dataA;
    });
}

export async function obterMapa(id) {
    let remoto = null;
    const user = await aguardarAuth().catch(() => null);
    const uid = user?.uid;

    try {
        const snap = await Promise.race([
            getDoc(doc(db, COL, id)),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore indisponível')), 5000))
        ]);
        if (snap.exists()) {
            remoto = { id: snap.id, ...snap.data() };
        }
    } catch (e) {
        console.warn('[Mapas] Consulta remota Firestore falhou ou sem permissão:', e?.message || e);
        remoto = null;
    }

    // Busca local (IndexedDB)
    let local = await idbGetMapa(id).catch(() => null);

    // Fallback: se não estiver nem no Firestore nem no IndexedDB, tenta buscar no Django backend se ID for numérico ou compatível
    if (!remoto && !local) {
        try {
            const resp = await fetch(`/api/mapas/${id}/`, { credentials: 'same-origin' });
            if (resp.ok) {
                const dadosBackend = await resp.json();
                if (dadosBackend?.ok && dadosBackend.mapa) {
                    const m = dadosBackend.mapa;
                    local = {
                        id: String(m.id),
                        titulo: m.titulo,
                        ownerUid: uid || 'usuario_local',
                        nodes: Array.isArray(m.dados_json?.nodes) ? m.dados_json.nodes : (m.dados_json?.root ? [] : []),
                        dados_json: m.dados_json,
                        isPublic: false,
                        updatedAt: m.atualizado_em || Date.now(),
                        dirty: false
                    };
                    await idbPutMapa(local).catch(() => {});
                }
            }
        } catch (_) {
            // Ignora erro se backend Django não estiver acessível
        }
    }

    if (local && remoto) {
        const r = await resolverConflito(local, remoto);
        const escolhido = (r.usar === 'local') ? { ...remoto, ...local, id } : remoto;
        if (!escolhido.ownerUid && uid) escolhido.ownerUid = uid;
        return escolhido;
    }

    const mapaFinal = remoto || local;
    if (mapaFinal) {
        // Se o mapa não tiver ownerUid mas o usuário estiver logado, vincula ao usuário atual
        if (!mapaFinal.ownerUid && uid) {
            mapaFinal.ownerUid = uid;
            await idbPutMapa(mapaFinal).catch(() => {});
        }
    }
    return mapaFinal;
}

export async function salvarMapa(id, patch) {
    const user = await aguardarAuth().catch(() => null);
    const uid = user?.uid;
    const payload = { ...patch, updatedAt: Date.now() };
    await idbPutMapa({ id, ownerUid: uid, ...payload, dirty: true }).catch(() => {});

    // Sincroniza também com o backend Django se viável
    try {
        const csrfToken = document.cookie.split('; ').find(row => row.startsWith('csrftoken='))?.split('=')[1] || '';
        await fetch('/api/mapas/salvar/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': csrfToken
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                id: isNaN(Number(id)) ? null : Number(id),
                titulo: patch.titulo,
                dados_json: { nodes: patch.nodes }
            })
        }).catch(() => {});
    } catch (_) {}

    if (!uid || !navigator.onLine) return;
    try {
        await setDoc(doc(db, COL, id), {
            ownerUid: uid,
            ...patch,
            updatedAt: serverTimestamp()
        }, { merge: true });
        await idbPutMapa({ id, ownerUid: uid, ...payload, dirty: false }).catch(() => {});
    } catch (err) {
        console.warn('Sync Firestore adiado (offline ou sem permissão remota):', err);
    }
}

export async function excluirMapa(id) {
    const user = await aguardarAuth().catch(() => null);
    // 1. Remove do IndexedDB sempre
    await idbDeleteMapa(id).catch(() => {});

    // 2. Remove do Backend Django se id for numérico
    if (!isNaN(Number(id))) {
        try {
            const csrfToken = document.cookie.split('; ').find(row => row.startsWith('csrftoken='))?.split('=')[1] || '';
            await fetch(`/api/mapas/excluir/${id}/`, {
                method: 'POST',
                headers: { 'X-CSRFToken': csrfToken },
                credentials: 'same-origin'
            }).catch(() => {});
        } catch (_) {}
    }

    // 3. Remove do Firestore se estiver autenticado e online
    if (user && navigator.onLine) {
        try {
            await deleteDoc(doc(db, COL, id));
        } catch (err) {
            console.warn('[Mapas] Exclusão remota Firestore falhou ou sem permissão:', err);
            // Não interrompe o fluxo para o usuário se já removeu localmente
        }
    }
}

export function observarMapa(id, callback) {
    return onSnapshot(doc(db, COL, id), (snap) => {
        if (!snap.exists()) callback(null);
        else callback({ id: snap.id, ...snap.data() });
    });
}

export async function clonarMapa(origem, titulo) {
    return criarMapa({
        titulo: titulo || `${origem.titulo || 'Mapa'} (cópia)`,
        nodes: (origem.nodes || []).map((n) => ({ ...n }))
    });
}

export async function ativarCompartilhamento(id) {
    const token = novoId().replace(/-/g, '').slice(0, 16);
    await salvarMapa(id, { isPublic: true, shareToken: token });
    return token;
}

export async function desativarCompartilhamento(id) {
    await salvarMapa(id, { isPublic: false, shareToken: null });
}

export async function obterMapaPublico(token) {
    if (!token) return null;
    const q = query(
        collection(db, COL),
        where('isPublic', '==', true),
        where('shareToken', '==', token),
        limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
}

export async function listarTemplatesPublicos() {
    const q = query(
        collection(db, COL),
        where('isPublic', '==', true),
        where('isTemplate', '==', true),
        orderBy('updatedAt', 'desc'),
        limit(24)
    );
    try {
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
        return [];
    }
}

export async function publicarTemplate(mapa, dados = {}) {
    const uid = await uidAtual();
    if (!mapa || mapa.ownerUid !== uid) throw new Error('Você só pode publicar mapas da sua conta.');
    const titulo = String(dados.titulo || mapa.titulo || '').trim().slice(0, 120);
    if (!titulo) throw new Error('Informe um título para o template.');
    const ref = await addDoc(collection(db, COL), {
        ownerUid: uid,
        titulo,
        descricao: String(dados.descricao || '').trim().slice(0, 300),
        area: String(dados.area || 'Geral').trim().slice(0, 60),
        nodes: (mapa.nodes || []).map((node) => ({ ...node })),
        isPublic: true,
        isTemplate: true,
        shareToken: null,
        workspaceId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });
    return ref.id;
}

let saveTimer = null;
export function agendarAutosave(id, getter, onStatus) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
        try {
            onStatus?.(navigator.onLine ? 'salvando' : 'offline');
            const dados = getter();
            await salvarMapa(id, dados);
            onStatus?.(navigator.onLine ? 'salvo' : 'offline');
        } catch (err) {
            console.warn('Autosave:', err);
            onStatus?.('erro', err.message);
        }
    }, 700);
}

quandoOnline(async () => {
    try {
        const { idbListarSujos } = await import('./mapas-offline.js');
        const sujos = await idbListarSujos();
        for (const m of sujos) {
            if (!m.id) continue;
            await salvarMapa(m.id, { titulo: m.titulo, nodes: m.nodes, workspaceId: m.workspaceId || null });
        }
    } catch {
        /* ignore */
    }
});
