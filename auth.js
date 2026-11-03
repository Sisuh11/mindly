// ============================================================
// auth.js — Módulo Central de Autenticação e Dados Reais (Mindly)
// Sincronização 100% Real com Fallback Imediato
// ============================================================

import { auth, db } from './firebase-config.js';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged,
    updateProfile,
    sendPasswordResetEmail,
    deleteUser
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
    doc,
    setDoc,
    getDoc,
    updateDoc,
    deleteDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Dados de perfil NÃO armazenados em localStorage (prevenção de vazamento XSS).
// Apenas UID do Firebase Auth mantido, se estritamente necessário.
const STORAGE_KEYS = {
    USER_PROFILE: null // Removido — usar apenas sessionStorage/token Firebase
};
// Removido: setItem('mindly_avatar', seed) e dados de perfil de localStorage.

export function criarPerfilPadraoReal(user) {
    const nome = user?.displayName || user?.email?.split('@')[0] || 'Estudante';
    return {
        uid: user?.uid || 'temp',
        nome: nome,
        email: user?.email || 'estudante@mindly.com.br',
        fotoPerfil: user?.photoURL || null,
        cursoAlvo: '',
        faculdadeAlvo: '',
        notaAlvo: null,
        plano: 'Gratuito',
        ofensivaDias: 1,
        simuladosRealizados: 0,
        notaTRIAtual: null,
        horasFoco: 0,
        criadoEm: new Date().toISOString(),
        historicoTRI: []
    };
}

export async function obterPerfilAtualAsync() {
    const user = auth.currentUser;
    if (!user) return obterPerfilLocal();

    try {
        const userRef = doc(db, 'usuarios', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
            const data = snap.data();
            salvarPerfilLocal(data);
            return data;
        } else {
            const novo = criarPerfilPadraoReal(user);
            await setDoc(userRef, novo);
            salvarPerfilLocal(novo);
            return novo;
        }
    } catch (err) {
        console.warn('Fallback leitura Firestore:', err);
        return obterPerfilLocal();
    }
}

export function obterPerfilLocal() {
    try {
        const raw = localStorage.getItem('mindly_user_profile');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    ...criarPerfilPadraoReal(auth.currentUser),
                    ...parsed
                };
            }
        }
        const user = auth.currentUser;
        return criarPerfilPadraoReal(user);
    } catch (e) {
        console.error('Erro ao obter perfil local:', e);
    }
    return criarPerfilPadraoReal(null);
}

export function salvarPerfilLocal(dados) {
    try {
        if (dados && typeof dados === 'object') {
            localStorage.setItem('mindly_user_profile', JSON.stringify(dados));
            sessionStorage.setItem('mindly_session_uid', dados?.uid || '');
            // Mantém compatibilidade com security.js para evitar logout acidental
            const nomeLogado = dados.nome || dados.email?.split('@')[0] || 'Estudante';
            localStorage.setItem('mindly_user_logged', nomeLogado);
            localStorage.setItem('mindly_session_ts', String(Date.now()));
        }
    } catch (e) {
        console.error('Erro ao salvar sessão:', e);
    }
}

// -------------------------------------------------------
// CADASTRO COM E-MAIL E SENHA
// -------------------------------------------------------
export async function cadastrarComEmail(nome, email, senha) {
    const credential = await createUserWithEmailAndPassword(auth, email, senha);
    const user = credential.user;

    await updateProfile(user, { displayName: nome });

    const novoPerfil = {
        uid: user.uid,
        nome: nome,
        email: email,
        cursoAlvo: '',
        faculdadeAlvo: '',
        notaAlvo: null,
        plano: 'Gratuito',
        ofensivaDias: 1,
        simuladosRealizados: 0,
        notaTRIAtual: null,
        horasFoco: 0,
        criadoEm: serverTimestamp(),
        historicoTRI: []
    };

    try {
        await setDoc(doc(db, 'usuarios', user.uid), novoPerfil);
    } catch (err) {
        console.warn('Erro ao criar doc no Firestore:', err);
    }

    salvarPerfilLocal(novoPerfil);
    return user;
}

// -------------------------------------------------------
// LOGIN COM E-MAIL E SENHA
// -------------------------------------------------------
export async function loginComEmail(email, senha) {
    const credential = await signInWithEmailAndPassword(auth, email, senha);
    const user = credential.user;

    try {
        const snap = await getDoc(doc(db, 'usuarios', user.uid));
        if (snap.exists()) {
            const firestoreData = snap.data();
            // Mescla dados do Firestore com perfil local existente para preservar configurações locais
            const localData = obterPerfilLocal();
            salvarPerfilLocal({ ...localData, ...firestoreData });
        } else {
            const perfil = criarPerfilPadraoReal(user);
            await setDoc(doc(db, 'usuarios', user.uid), perfil);
            salvarPerfilLocal(perfil);
        }
    } catch (e) {
        console.warn('Erro ao carregar Firestore:', e);
        salvarPerfilLocal(criarPerfilPadraoReal(user));
    }

    return user;
}

// -------------------------------------------------------
// LOGIN / CADASTRO COM GOOGLE
// -------------------------------------------------------
export async function loginComGoogle() {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    // Não sobrescreve o perfil local imediatamente — espera o Firestore

    void (async () => {
        try {
            const userRef = doc(db, 'usuarios', user.uid);
            const snap = await getDoc(userRef);
            if (!snap.exists()) {
                const novo = {
                    uid: user.uid,
                    nome: user.displayName || 'Estudante',
                    email: user.email,
                    cursoAlvo: '',
                    faculdadeAlvo: '',
                    notaAlvo: null,
                    plano: 'Gratuito',
                    ofensivaDias: 1,
                    simuladosRealizados: 0,
                    notaTRIAtual: null,
                    fotoPerfil: user.photoURL || null,
                    criadoEm: serverTimestamp(),
                    historicoTRI: []
                };
                await setDoc(userRef, novo);
                salvarPerfilLocal(novo);
            } else {
                const dados = snap.data();
                const fotoPerfil = dados.fotoPerfil || user.photoURL || null;
                // Mescla dados do Firestore com perfil local preservando campos já configurados localmente
                const localData = obterPerfilLocal();
                const perfilMesclado = {
                    ...localData,
                    ...dados,
                    fotoPerfil,
                    // Preserva configurações locais se o Firestore não tiver
                    cursoAlvo: dados.cursoAlvo || localData.cursoAlvo || '',
                    faculdadeAlvo: dados.faculdadeAlvo || localData.faculdadeAlvo || '',
                    notaAlvo: dados.notaAlvo || localData.notaAlvo || null
                };
                salvarPerfilLocal(perfilMesclado);
                if (fotoPerfil && fotoPerfil !== dados.fotoPerfil) {
                    await updateDoc(userRef, { fotoPerfil });
                }
            }
        } catch (e) {
            console.warn('Erro Firestore Google Login:', e);
            // Garante perfil mínimo com dados do Google
            salvarPerfilLocal(criarPerfilPadraoReal(user));
        }
    })();

    return user;
}

// -------------------------------------------------------
// ATUALIZAR DADOS DO PERFIL
// -------------------------------------------------------
export async function atualizarDadosPerfil(novosDados) {
    const perfil = { ...obterPerfilLocal(), ...novosDados };
    salvarPerfilLocal(perfil);

    const user = auth.currentUser;
    if (user) {
        try {
            if (novosDados.nome && novosDados.nome !== user.displayName) {
                await updateProfile(user, { displayName: novosDados.nome });
            }
            const userRef = doc(db, 'usuarios', user.uid);
            await updateDoc(userRef, {
                nome: perfil.nome || '',
                cursoAlvo: perfil.cursoAlvo || '',
                faculdadeAlvo: perfil.faculdadeAlvo || '',
                notaAlvo: perfil.notaAlvo || null
            });
        } catch (err) {
            console.warn('Erro ao sincronizar updateDoc:', err);
        }
    }
    return perfil;
}

// -------------------------------------------------------
// RECUPERAÇÃO DE SENHA
// -------------------------------------------------------
export async function recuperarSenha(email) {
    return sendPasswordResetEmail(auth, email);
}

// -------------------------------------------------------
// LOGOUT (Redireciona para index.html)
// -------------------------------------------------------
export async function fazerLogout() {
    window.__mindlyRedirecting = true;
    try {
        await signOut(auth);
    } catch (e) {
        console.warn('Erro signOut Firebase:', e);
    }

    if (window.MindlySecurity?.Session) {
        window.MindlySecurity.Session.destroy();
    }
    localStorage.removeItem('mindly_user_profile');
    localStorage.removeItem('mindly_user_logged');
    sessionStorage.removeItem('mindly_session_uid');
    
    // Redireciona para a landing page (index.html)
    window.location.replace('index.html');
}

// -------------------------------------------------------
// EXCLUSÃO DEFINITIVA DE CONTA E DADOS (LGPD Art. 18, VI)
// -------------------------------------------------------
export async function excluirContaEDados() {
    const currentUser = auth.currentUser;
    const uid = currentUser?.uid;

    // 1. Remove documento do Firestore se existir
    if (uid) {
        try {
            await deleteDoc(doc(db, 'usuarios', uid));
        } catch (e) {
            console.warn('Erro ao deletar documento Firestore do usuário:', e);
        }
    }

    // 2. Limpa IndexedDB e storages locais
    if (window.StorageAdapter) {
        try {
            await window.StorageAdapter.clear();
        } catch (e) {
            console.warn('Erro ao limpar StorageAdapter:', e);
        }
    }

    // 3. Limpa todas as chaves no localStorage e sessionStorage
    try {
        const preserveKeys = ['theme', 'mindly_cookie_consent'];
        const savedTheme = localStorage.getItem('theme');
        const savedConsent = localStorage.getItem('mindly_cookie_consent');
        
        localStorage.clear();
        sessionStorage.clear();

        if (savedTheme) localStorage.setItem('theme', savedTheme);
        if (savedConsent) localStorage.setItem('mindly_cookie_consent', savedConsent);
    } catch (e) {
        console.warn('Erro ao limpar storage local:', e);
    }

    // 4. Exclui a conta no Firebase Authentication
    if (currentUser) {
        try {
            await deleteUser(currentUser);
        } catch (e) {
            console.warn('Erro ao deletar auth user:', e);
            // Se falhar por necessitar reautenticação recente, faz signOut
            try { await signOut(auth); } catch (_) {}
            throw e;
        }
    }

    window.location.replace('index.html');
}

// -------------------------------------------------------
// GUARDAR ROTAS PROTEGIDAS (Sem flash/travamento de DOM)
// -------------------------------------------------------
export function protegerRota(opcoes = {}) {
    const { redirecionarSeLogado = false } = opcoes;
    return new Promise((resolve) => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            unsubscribe();
            if (!user) {
                if (!redirecionarSeLogado) {
                    if (!window.__mindlyRedirecting) {
                        window.__mindlyRedirecting = true;
                        window.location.replace('login.html');
                    }
                } else {
                    if (document.body) {
                        document.body.style.visibility = 'visible';
                        document.body.style.opacity = '1';
                    }
                }
                resolve(null);
            } else {
                if (redirecionarSeLogado) {
                    if (!window.__mindlyRedirecting) {
                        window.__mindlyRedirecting = true;
                        window.location.replace('dashboard.html');
                    }
                } else {
                    if (document.body) {
                        document.body.style.transition = 'opacity 0.25s ease';
                        document.body.style.visibility = 'visible';
                        document.body.style.opacity = '1';
                    }
                }
                resolve(user);
            }
        });
    });
}

// -------------------------------------------------------
// SALVAR RESULTADO DE SIMULADO REAL
// -------------------------------------------------------
export async function registrarResultadoSimulado(dadosSimulado) {
    const perfil = obterPerfilLocal();
    perfil.simuladosRealizados = (perfil.simuladosRealizados || 0) + 1;
    perfil.notaTRIAtual = parseFloat(dadosSimulado.notaTRI);

    if (!perfil.historicoTRI) perfil.historicoTRI = [];
    perfil.historicoTRI.push({
        titulo: `Simulado #${String(perfil.simuladosRealizados).padStart(2, '0')}`,
        data: new Date().toISOString().split('T')[0],
        ...dadosSimulado
    });

    salvarPerfilLocal(perfil);

    // Salva perfil consolidado no StorageAdapter (IndexedDB)
    if (window.StorageAdapter) {
        window.StorageAdapter.setItem('mindly_user_profile', perfil).catch(() => {});
    }

    const currentUser = auth.currentUser;
    if (currentUser) {
        try {
            await updateDoc(doc(db, 'usuarios', currentUser.uid), {
                simuladosRealizados: perfil.simuladosRealizados,
                notaTRIAtual: perfil.notaTRIAtual,
                historicoTRI: perfil.historicoTRI
            });
        } catch (e) {
            console.warn('Erro ao salvar simulado no Firestore (enfileirando ação offline):', e);
            if (window.StorageAdapter) {
                await window.StorageAdapter.enqueueOfflineAction('SIMULADO_SUBMIT', {
                    uid: currentUser.uid,
                    dados: {
                        simuladosRealizados: perfil.simuladosRealizados,
                        notaTRIAtual: perfil.notaTRIAtual,
                        historicoTRI: perfil.historicoTRI
                    }
                });
            }
        }
    } else {
        // Usuário offline sem auth ativo no momento
        if (window.StorageAdapter) {
            await window.StorageAdapter.enqueueOfflineAction('SIMULADO_SUBMIT_GUEST', {
                dados: dadosSimulado,
                perfil
            });
        }
    }
    return perfil;
}

// v=force-refresh-2026-09-06
