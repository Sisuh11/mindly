// ============================================================
// mapas-workspaces.js — Workspaces Colaborativos e Públicos Mindly
// Papéis: Admin / Editor / Leitor + Políticas: Aberto / Moderado / Restrito
// ============================================================

import { auth, db } from './firebase-config.js';
import {
    addDoc,
    collection,
    doc,
    deleteDoc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';

/**
 * Cria um novo workspace.
 * @param {string} nome Nome do workspace
 * @param {string} descricao Descrição ou objetivo
 * @param {'aberto'|'moderado'|'restrito'} politicaEntrada Política de entrada
 */
export async function criarWorkspace(nome, descricao = '', politicaEntrada = 'aberto') {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Login necessário para criar um workspace.');
    const validPoliticas = new Set(['aberto', 'moderado', 'restrito']);
    const politica = validPoliticas.has(politicaEntrada) ? politicaEntrada : 'aberto';

    const ref = await addDoc(collection(db, 'workspaces'), {
        nome: String(nome || '').trim(),
        descricao: String(descricao || '').trim(),
        politicaEntrada: politica,
        isPublic: politica !== 'restrito',
        ownerUid: uid,
        membrosCount: 1,
        mapasCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });

    // Registra criador como admin
    await setDoc(doc(db, 'workspaces', ref.id, 'membros', uid), {
        role: 'admin',
        displayName: auth.currentUser.displayName || 'Admin',
        joinedAt: serverTimestamp()
    });

    try {
        await setDoc(doc(db, 'usuarios', uid, 'workspaces', ref.id), {
            workspaceId: ref.id,
            role: 'admin',
            joinedAt: serverTimestamp()
        });
    } catch (e) {
        console.warn('[Workspaces] Falha ao registrar workspace no perfil do usuário:', e);
    }

    await registrarAuditoria(ref.id, 'workspace.create', { nome, politica });
    return ref.id;
}

/**
 * Explora workspaces públicos disponíveis na comunidade.
 * @param {string} termoBusca Filtro opcional por nome/descrição
 */
export async function explorarWorkspaces(termoBusca = '') {
    try {
        const q = query(
            collection(db, 'workspaces'),
            where('isPublic', '==', true),
            limit(40)
        );
        const snap = await getDocs(q);
        let items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

        if (termoBusca && termoBusca.trim()) {
            const t = termoBusca.trim().toLowerCase();
            items = items.filter(w =>
                (w.nome || '').toLowerCase().includes(t) ||
                (w.descricao || '').toLowerCase().includes(t)
            );
        }

        // Ordena por data de criação / atualização decrescente
        items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        return items;
    } catch (err) {
        console.warn('[Workspaces] Falha ao explorar workspaces públicos:', err.message);
        return [];
    }
}

/**
 * Lista os workspaces dos quais o usuário autenticado participa ou é dono.
 */
export async function listarMeusWorkspaces() {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    try {
        const owned = await getDocs(query(collection(db, 'workspaces'), where('ownerUid', '==', uid))).catch(() => ({ docs: [] }));
        const participacoes = await getDocs(collection(db, 'usuarios', uid, 'workspaces')).catch(() => ({ docs: [] }));
        const ids = new Set(owned.docs.map((d) => d.id));
        const memberIds = participacoes.docs.map((d) => d.id).filter(Boolean);
        const extras = await Promise.all(
            memberIds
                .filter((id) => !ids.has(id))
                .map((id) => getDoc(doc(db, 'workspaces', id)).catch(() => ({ exists: () => false })))
        );
        const list = [
            ...owned.docs.map((d) => ({ id: d.id, ...d.data() })),
            ...extras.filter((d) => d.exists && d.exists()).map((d) => ({ id: d.id, ...d.data() }))
        ];
        return list.sort((a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
    } catch (err) {
        console.warn('[Workspaces] Falha ao listar meus workspaces:', err.message);
        return [];
    }
}

/**
 * Entra diretamente em um workspace público com política 'aberto'.
 * Papel padrão concedido: 'leitor' (segurança: não concede editor/admin automaticamente).
 */
export async function entrarWorkspaceAberto(workspaceId) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Login necessário para entrar no workspace.');

    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (!wsSnap.exists()) throw new Error('Workspace não encontrado.');
    const wsData = wsSnap.data();

    if (wsData.politicaEntrada === 'restrito') {
        throw new Error('Este workspace é restrito a convidados pelos administradores.');
    }
    if (wsData.politicaEntrada === 'moderado') {
        throw new Error('Este workspace requer aprovação de um administrador.');
    }

    // Papel concedido: leitor
    const role = 'leitor';
    await setDoc(doc(db, 'workspaces', workspaceId, 'membros', uid), {
        role,
        displayName: auth.currentUser.displayName || 'Estudante',
        joinedAt: serverTimestamp()
    });

    try {
        await setDoc(doc(db, 'usuarios', uid, 'workspaces', workspaceId), {
            workspaceId,
            role,
            joinedAt: serverTimestamp()
        });
    } catch (e) {
        console.warn('[Workspaces] Falha ao salvar no perfil do usuário:', e);
    }

    // Incrementa contagem de membros
    try {
        await updateDoc(doc(db, 'workspaces', workspaceId), {
            membrosCount: (wsData.membrosCount || 1) + 1,
            updatedAt: serverTimestamp()
        });
    } catch (_) {}

    await registrarAuditoria(workspaceId, 'member.join_public', { role });
    return role;
}

/**
 * Solicita entrada em um workspace moderado.
 */
export async function solicitarEntradaWorkspace(workspaceId, mensagem = '') {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Login necessário para solicitar entrada.');

    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (!wsSnap.exists()) throw new Error('Workspace não encontrado.');

    await setDoc(doc(db, 'workspaces', workspaceId, 'solicitacoes', uid), {
        uid,
        displayName: auth.currentUser.displayName || 'Estudante Mindly',
        email: auth.currentUser.email ? auth.currentUser.email.replace(/(.{2})(.*)(@.*)/, '$1***$3') : '', // Mascarado por privacidade
        mensagem: String(mensagem || '').trim(),
        status: 'pendente',
        createdAt: serverTimestamp()
    });

    await registrarAuditoria(workspaceId, 'member.request_join', { uid });
    return true;
}

/**
 * Lista solicitações de entrada pendentes (somente admin).
 */
export async function listarSolicitacoesPendentes(workspaceId) {
    try {
        const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'solicitacoes'));
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(s => s.status === 'pendente')
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    } catch (e) {
        console.warn('[Workspaces] Falha ao listar solicitações:', e);
        return [];
    }
}

/**
 * Aprova ou rejeita solicitação de entrada (somente admin).
 */
export async function responderSolicitacao(workspaceId, solicitanteUid, aprovar = true, role = 'leitor') {
    if (aprovar) {
        await setDoc(doc(db, 'workspaces', workspaceId, 'membros', solicitanteUid), {
            role,
            displayName: 'Membro Aprovado',
            joinedAt: serverTimestamp()
        });
        try {
            await setDoc(doc(db, 'usuarios', solicitanteUid, 'workspaces', workspaceId), {
                workspaceId,
                role,
                joinedAt: serverTimestamp()
            });
        } catch (_) {}

        await deleteDoc(doc(db, 'workspaces', workspaceId, 'solicitacoes', solicitanteUid));
        await registrarAuditoria(workspaceId, 'member.approve', { solicitanteUid, role });
    } else {
        await deleteDoc(doc(db, 'workspaces', workspaceId, 'solicitacoes', solicitanteUid));
        await registrarAuditoria(workspaceId, 'member.reject', { solicitanteUid });
    }
}

/**
 * Convidar membro diretamente por UID (para workspaces restritos ou adições diretas de admin).
 */
export async function convidarMembro(workspaceId, memberUid, role = 'editor') {
    const allowed = new Set(['admin', 'editor', 'leitor']);
    if (!allowed.has(role)) throw new Error('Papel inválido.');
    await setDoc(doc(db, 'workspaces', workspaceId, 'membros', memberUid), {
        role,
        invitedBy: auth.currentUser?.uid || 'admin',
        joinedAt: serverTimestamp()
    });
    try {
        await setDoc(doc(db, 'usuarios', memberUid, 'workspaces', workspaceId), {
            workspaceId,
            role,
            joinedAt: serverTimestamp()
        });
    } catch (_) {}
    await registrarAuditoria(workspaceId, 'member.invite', { memberUid, role });
}

/**
 * Altera papel de um membro (somente admin).
 */
export async function alterarPapelMembro(workspaceId, memberUid, novoRole) {
    const allowed = new Set(['admin', 'editor', 'leitor']);
    if (!allowed.has(novoRole)) throw new Error('Papel inválido.');
    await updateDoc(doc(db, 'workspaces', workspaceId, 'membros', memberUid), {
        role: novoRole
    });
    try {
        await updateDoc(doc(db, 'usuarios', memberUid, 'workspaces', workspaceId), {
            role: novoRole
        });
    } catch (_) {}
    await registrarAuditoria(workspaceId, 'member.role_change', { memberUid, novoRole });
}

/**
 * Remove um membro do workspace (somente admin ou o próprio membro saindo).
 */
export async function removerMembro(workspaceId, memberUid) {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'membros', memberUid));
    try {
        await deleteDoc(doc(db, 'usuarios', memberUid, 'workspaces', workspaceId));
    } catch (_) {}
    await registrarAuditoria(workspaceId, 'member.remove', { memberUid });
}

/**
 * Consulta o papel do usuário logado no workspace.
 */
export async function papelNoWorkspace(workspaceId) {
    const uid = auth.currentUser?.uid;
    if (!uid || !workspaceId) return null;
    try {
        // Se for o dono do doc, é sempre admin
        const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId)).catch(() => null);
        if (wsSnap?.exists() && wsSnap.data().ownerUid === uid) {
            return 'admin';
        }

        const snap = await Promise.race([
            getDoc(doc(db, 'workspaces', workspaceId, 'membros', uid)),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
        ]);
        return snap.exists() ? snap.data().role : null;
    } catch (e) {
        console.warn('[Workspaces] Falha ao consultar papel no workspace:', e?.message || e);
        return null;
    }
}

/**
 * Registra ação na auditoria do workspace.
 */
export async function registrarAuditoria(workspaceId, acao, detalhes = {}) {
    if (!workspaceId) return;
    try {
        await addDoc(collection(db, 'workspaces', workspaceId, 'auditoria'), {
            acao,
            detalhes,
            uid: auth.currentUser?.uid || null,
            at: serverTimestamp()
        });
    } catch (e) {
        console.warn('Auditoria:', e);
    }
}

/**
 * Lista o log de auditoria do workspace.
 */
export async function listarAuditoria(workspaceId) {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'auditoria'));
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0))
        .slice(0, 50);
}

/**
 * Lista membros preservando a privacidade (não expõe emails completos).
 */
export async function listarMembros(workspaceId) {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'membros'));
    return snap.docs.map((d) => {
        const data = d.data();
        let display = data.displayName || '';
        if (!display && data.email) {
            // Mascara email por segurança
            display = data.email.replace(/(.{2})(.*)(@.*)/, '$1***$3');
        }
        return {
            uid: d.id,
            displayName: display || `Membro (${d.id.substring(0, 6)}...)`,
            role: data.role || 'leitor',
            joinedAt: data.joinedAt || null
        };
    });
}

/**
 * Lista mapas criados neste workspace.
 */
export async function listarMapasDoWorkspace(workspaceId) {
    if (!workspaceId) return [];
    const q = query(
        collection(db, 'mapas'),
        where('workspaceId', '==', workspaceId)
    );
    const snap = await getDocs(q);
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
}
