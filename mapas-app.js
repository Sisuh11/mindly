// ============================================================
// mapas-app.js — editor: IA, autosave, estudo, exportação
// ============================================================

import { protegerRota } from './auth.js';
import { MindlyDialog } from './js/components/modal-overlay.js';
import { auth } from './firebase-config.js';
import {
    agendarAutosave,
    ativarCompartilhamento,
    desativarCompartilhamento,
    obterMapa,
    salvarMapa
} from './mapas-store.js';
import { criarRede } from './mapas-editor.js';
import { arquivoParaInline, chamarGemini, chamarGeminiStream } from './mapas-ai.js';
import { exportarMarkdown, exportarPdf, exportarPng } from './mapas-export.js';
import {
    CORES,
    flashcardsLocais,
    mapaVazio,
    ordemApresentacao,
    progressoChecklist,
    resumoMapa,
    treeFromGemini
} from './mapas-tree.js';
import { iniciarNextGen } from './mapas-next.js';
import { MindlySDK } from './mindly-plugins.js';
import { papelNoWorkspace } from './mapas-workspaces.js';

const params = new URLSearchParams(location.search);
const mapaId = params.get('id');
if (!mapaId) location.replace('mapas.html');

const user = await protegerRota();
let mapa = null;
try {
    mapa = await obterMapa(mapaId);
} catch (err) {
    console.warn('[Mapa] Erro ao carregar mapa:', err);
}

if (!mapa) {
    // Se o mapa ainda não existe ou não foi retornado, cria estrutura vazia para evitar crash
    mapa = mapaVazio('Mapa mental');
    mapa.id = mapaId;
    mapa.ownerUid = user?.uid;
}

const souDono = !mapa.ownerUid || mapa.ownerUid === user?.uid;
let papel = null;
if (mapa.workspaceId) {
    try {
        papel = await papelNoWorkspace(mapa.workspaceId);
    } catch (_) {
        papel = null;
    }
}
const somenteLeitura = !!mapa.isPublic || (!souDono && !['admin', 'editor'].includes(papel));

const tituloInput = document.getElementById('tituloMapa');
const statusEl = document.getElementById('statusSave');
const progressBar = document.querySelector('#progressChecklist span');
const progressLbl = document.getElementById('progressLabel');
tituloInput.value = mapa.titulo || 'Mapa mental';

let rawNodes = Array.isArray(mapa.nodes) 
    ? mapa.nodes 
    : (Array.isArray(mapa.dados_json?.nodes) 
        ? mapa.dados_json.nodes 
        : (mapa.dados_json?.root ? treeFromGemini(mapa.dados_json).nodes : []));

if (!rawNodes || rawNodes.length === 0) {
    rawNodes = mapaVazio(mapa.titulo || 'Mapa mental').nodes;
}

const containerNetwork = document.getElementById('mapaNetwork');
const editor = criarRede(containerNetwork, onGraphChange, { somenteLeitura });
editor.setNodes(rawNodes, { relayout: !rawNodes.some((n) => n.x || n.y) });

let presentIdx = 0;
let presentOn = false;
let cards = [];
let cardIdx = 0;
let quiz = [];
let quizIdx = 0;

function onGraphChange(nodes) {
    atualizarProgresso(nodes);
    if (!somenteLeitura) {
        agendarAutosave(
            mapaId,
            () => ({
                titulo: tituloInput.value.trim() || 'Mapa mental',
                nodes: editor.getNodes()
            }),
            (st) => {
                const map = { salvando: 'Salvando…', salvo: 'Salvo', erro: 'Falha ao salvar', offline: 'Offline — aparelho' };
                statusEl.textContent = map[st] || st;
            }
        );
    }
}

function atualizarProgresso(nodes) {
    const p = progressoChecklist(nodes);
    progressBar.style.width = `${p.pct}%`;
    progressLbl.textContent = `${p.feitos}/${p.total} tópicos concluídos`;
}

tituloInput.addEventListener('change', () => onGraphChange(editor.getNodes()));

document.getElementById('btnFilho').onclick = () => editor.addChild();
document.getElementById('btnIrmao').onclick = () => editor.addSibling();
document.getElementById('btnApagar').onclick = () => editor.removeSelected();
const modalRenomear = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalRenomear'));
const inputRenomear = document.getElementById('inputRenomear');
document.getElementById('btnRenomear').onclick = () => {
    const id = editor.getSelectedId();
    const node = editor.getNodes().find((item) => item.id === id);
    if (!node) return;
    inputRenomear.value = node.label || '';
    modalRenomear.show();
    setTimeout(() => inputRenomear.select(), 100);
};
document.getElementById('formRenomear').addEventListener('submit', (event) => {
    event.preventDefault();
    editor.renameSelected(inputRenomear.value);
    modalRenomear.hide();
});
document.getElementById('btnFit').onclick = () => editor.fit();
document.getElementById('btnLayout').onclick = () => editor.relayout();

const coresWrap = document.getElementById('coresNos');
coresWrap.innerHTML = CORES.map(
    (c) => `<button type="button" class="color-dot" data-c="${c}" style="background:${c}" title="${c}"></button>`
).join('');
coresWrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-c]');
    if (!btn) return;
    const id = editor.getSelectedId();
    if (!id) return;
    editor.setNodes(editor.getNodes().map((n) => (n.id === id ? { ...n, color: btn.dataset.c } : n)));
});

document.getElementById('btnToggleDone').onclick = () => {
    const id = editor.getSelectedId();
    if (!id) return;
    editor.setNodes(editor.getNodes().map((n) => (n.id === id ? { ...n, done: !n.done } : n)));
};

document.getElementById('btnShare').onclick = async () => {
    if (!souDono) return;
    try {
        const token = await ativarCompartilhamento(mapaId);
        const url = `${location.origin}${location.pathname.replace(/mapa\.html.*/, '')}mapa-publico.html?s=${token}`;
        await navigator.clipboard.writeText(url);
        statusEl.textContent = 'Link público copiado';
        await MindlyDialog.alert(`Link de leitura copiado:\n${url}`, 'Compartilhar');
    } catch (err) {
        await MindlyDialog.alert(err.message, 'Erro');
    }
};

document.getElementById('btnUnshare').onclick = async () => {
    await desativarCompartilhamento(mapaId);
    statusEl.textContent = 'Mapa privado';
};

document.getElementById('btnMd').onclick = () => exportarMarkdown(editor.getNodes(), tituloInput.value);
document.getElementById('btnPng').onclick = () => exportarPng(editor.getCanvas(), tituloInput.value);
document.getElementById('btnPdf').onclick = () => exportarPdf(editor.getCanvas(), tituloInput.value);

function mapaPayload() {
    return { mapaResumo: resumoMapa(editor.getNodes(), tituloInput.value) };
}

async function runAi(action, extra, after) {
    statusEl.textContent = 'Gerando mapa com a Gemini…';
    try {
        const res = await chamarGemini(action, { ...mapaPayload(), ...extra });
        statusEl.textContent = 'Pronto';
        after(res);
    } catch (err) {
        statusEl.textContent = 'Erro na IA';
        MindlyDialog.alert(err.message, 'Erro na IA');
    }
}

document.getElementById('btnBrainstormEditor').onclick = async () => {
    const topico = await MindlyDialog.prompt('Tema para expandir com IA', tituloInput.value, 'Expansão com IA');
    if (!topico) return;
    runAi('brainstorm', { topico }, (res) => {
        if (!res.dados) { MindlyDialog.alert('Resposta inválida da IA. Tente novamente.', 'Erro'); return; }
        const gerado = treeFromGemini(res.dados, topico);
        editor.setNodes(gerado.nodes, { relayout: true });
        tituloInput.value = gerado.titulo;
    });
};

document.getElementById('btnTextoEditor').onclick = async () => {
    const texto = await MindlyDialog.prompt('Cole suas notas para converter em mapa mental:', '', 'Converter Notas em Mapa');
    if (!texto) return;
    runAi('textToMap', { texto, topico: texto }, (res) => {
        if (!res.dados) { MindlyDialog.alert('Resposta inválida da IA. Tente novamente.', 'Erro'); return; }
        const gerado = treeFromGemini(res.dados, 'Notas');
        editor.setNodes(gerado.nodes, { relayout: true });
        tituloInput.value = gerado.titulo;
        salvarMapa(mapaId, { titulo: gerado.titulo, nodes: gerado.nodes }).catch(() => {});
    });
};

document.getElementById('inputFoto').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const image = await arquivoParaInline(file);
    runAi('imageToMap', { image, topico: file.name }, async (res) => {
        if (!res.dados) { await MindlyDialog.alert('Não foi possível ler a imagem.', 'Erro'); return; }
        const gerado = treeFromGemini(res.dados, 'Lousa');
        editor.setNodes(gerado.nodes, { relayout: true });
        tituloInput.value = gerado.titulo;
    });
});

document.getElementById('btnExplicar').onclick = async () => {
    const nodes = editor.getNodes();
    const id = editor.getSelectedId();
    const n = nodes.find((x) => x.id === id);
    if (!n) { await MindlyDialog.alert('Selecione um tópico.', 'Aviso'); return; }
    runAi('explain', { topico: n.label }, (res) => {
        abrirChat();
        pushChat('ai', res.texto || 'Sem resposta.');
    });
};

const chatPanel = document.getElementById('chatPanel');
const chatMsgs = document.getElementById('chatMsgs');
const chatContextoLabel = document.getElementById('chatContextoLabel');
let historicoChatMapa = [];

document.getElementById('btnChat').onclick = () => {
    chatPanel.classList.toggle('hidden-panel');
    atualizarContextoChatMapa();
};
document.getElementById('btnFecharChatMapa')?.addEventListener('click', () => {
    chatPanel.classList.add('hidden-panel');
});

function abrirChat() {
    chatPanel.classList.remove('hidden-panel');
    atualizarContextoChatMapa();
}

function atualizarContextoChatMapa() {
    if (!chatContextoLabel) return;
    const nodes = editor.getNodes();
    const id = editor.getSelectedId();
    const sel = nodes.find((x) => x.id === id);
    if (sel && sel.label) {
        chatContextoLabel.textContent = `Tópico Selecionado: "${sel.label}"`;
    } else {
        chatContextoLabel.textContent = `Mapa: "${tituloInput.value || 'Geral'}"`;
    }
}

function renderMarkdownChat(texto) {
    const escape = (str) => String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
    return escape(texto)
        .replace(/^###\s+(.+)$/gm, '<strong class="d-block mt-2 mb-1">$1</strong>')
        .replace(/^##\s+(.+)$/gm, '<strong class="d-block mt-2 mb-1">$1</strong>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code class="px-1 rounded bg-secondary bg-opacity-10">$1</code>')
        .replace(/^\s*[-*]\s+(.+)$/gm, '• $1')
        .replace(/\n/g, '<br>');
}

function pushChat(who, text) {
    const div = document.createElement('div');
    div.className = `chat-bubble ${who}`;
    if (who === 'ai') {
        div.innerHTML = renderMarkdownChat(text);
    } else {
        div.textContent = text;
    }
    chatMsgs.appendChild(div);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
    return div;
}

document.getElementById('formChat').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('inputChat');
    const mensagem = input.value.trim();
    if (!mensagem) return;

    input.value = '';
    pushChat('user', mensagem);

    // Indicador discreto e animado de pensamento
    const digitando = document.createElement('div');
    digitando.className = 'chat-bubble ai chat-thinking';
    digitando.setAttribute('role', 'status');
    digitando.innerHTML = `
        <div class="d-flex align-items-center gap-2 text-muted">
            <i class="bi bi-stars text-primary spin"></i>
            <span class="small fw-semibold">Mindly IA está pensando...</span>
        </div>
    `;
    chatMsgs.appendChild(digitando);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;

    const btnSubmit = document.getElementById('btnEnviarChatMapa');
    if (btnSubmit) btnSubmit.disabled = true;

    // Constrói contexto inteligente do nó selecionado ou do mapa
    const nodes = editor.getNodes();
    const selId = editor.getSelectedId();
    const noSelecionado = nodes.find((x) => x.id === selId);
    const tituloMapa = tituloInput.value || 'Mapa mental';
    const contextoMapa = noSelecionado 
        ? `Mapa: "${tituloMapa}". O estudante está focalizado no nó "${noSelecionado.label}". Subtópicos: ${nodes.filter(n => n.parent === selId).map(n => n.label).join(', ') || 'nenhum'}.`
        : `Mapa mental sobre "${tituloMapa}".`;

    const systemInstruction = `Você é o Tutor de Elite Mindly AI integrado ao editor de mapas mentais para o ENEM.
Contexto de Trabalho: ${contextoMapa}
Diretrizes:
1. Responda com didática impecável, clareza e progressão conceitual (estilo professor particular).
2. Se o estudante fizer perguntas curtas como "me dê um exemplo", "explique melhor", "e agora?", continue imediatamente a explicação do tópico sem repetir introduções.
3. Se fizer sentido para o ENEM, forneça um exemplo cotidiano e 1 pergunta de checagem.
4. Mantenha as respostas bem formatadas em parágrafos e bullets.`;

    const payloadHistory = [...historicoChatMapa];
    historicoChatMapa.push({ role: 'user', parts: [{ text: mensagem }] });

    let iaMsgEl = null;
    let textoAcumulado = '';

    try {
        await chamarGeminiStream('chat', {
            mensagem,
            systemInstruction,
            history: payloadHistory.slice(-10),
            mapaResumo: resumoMapa(nodes, tituloMapa)
        }, (chunk, acumulado) => {
            if (digitando.parentNode) digitando.remove();
            if (!iaMsgEl) {
                iaMsgEl = document.createElement('div');
                iaMsgEl.className = 'chat-bubble ai';
                chatMsgs.appendChild(iaMsgEl);
            }
            textoAcumulado = acumulado;
            iaMsgEl.innerHTML = renderMarkdownChat(textoAcumulado);
            chatMsgs.scrollTop = chatMsgs.scrollHeight;
        });

        if (!textoAcumulado && digitando.parentNode) {
            digitando.remove();
            textoAcumulado = 'Entendido! Como posso ajudar você a aprofundar este tópico do mapa?';
            pushChat('ai', textoAcumulado);
        }

        historicoChatMapa.push({ role: 'model', parts: [{ text: textoAcumulado }] });

    } catch (err) {
        console.error('Falha no chat do mapa:', err);
        if (digitando.parentNode) digitando.remove();
        pushChat('ai', `Não foi possível consultar o tutor no momento: ${err.message || 'Tente novamente.'}`);
    } finally {
        if (btnSubmit) btnSubmit.disabled = false;
        chatMsgs.scrollTop = chatMsgs.scrollHeight;
    }
});

document.getElementById('btnFlash').onclick = () => {
    cards = flashcardsLocais(editor.getNodes());
    cardIdx = 0;
    if (!cards.length) {
        runAi('flashcards', {}, async (res) => {
            cards = res.dados?.cards || [];
            cardIdx = 0;
            // Integração: salva flashcards gerados no baralho do estudante
            if (window.StorageAdapter && cards.length) {
                try {
                    const deckAtual = (await window.StorageAdapter.getItem('mindly_flashcards', [])) || [];
                    const novos = cards.map((c, i) => ({
                        id: `map_${Date.now()}_${i}`,
                        disc: tituloInput.value || 'Geral',
                        q: c.frente,
                        a: c.verso
                    }));
                    await window.StorageAdapter.setItem('mindly_flashcards', [...deckAtual, ...novos]);
                    MindlyDialog.toast(`✨ ${novos.length} flashcards adicionados ao seu baralho!`, 'success');
                } catch (e) {
                    console.warn('[Flashcards] Erro ao sincronizar baralho:', e);
                }
            }
            mostrarCard();
            bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEstudo')).show();
        });
        return;
    }
    mostrarCard();
    document.getElementById('estudoTitulo').textContent = 'Flashcards';
    document.getElementById('estudoBody').innerHTML = '<div id="flashMount"></div>';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEstudo')).show();
    mostrarCard();
};

function mostrarCard() {
    document.getElementById('estudoTitulo').textContent = 'Flashcards';
    const mount = document.getElementById('estudoBody');
    if (!cards.length) {
        mount.innerHTML = '<p class="text-muted">Nenhum card. Adicione ramificações ao mapa.</p>';
        return;
    }
    const c = cards[cardIdx % cards.length];
    mount.innerHTML = `
      <div class="flash-inner">
        <div class="small text-muted mb-2">${cardIdx + 1}/${cards.length}</div>
        <h4 class="h5 fw-bold" id="flashQ">${escapeHtml(c.frente)}</h4>
        <p class="mb-0 d-none" id="flashA">${escapeHtml(c.verso)}</p>
      </div>
      <div class="d-flex gap-2 mt-3">
        <button class="btn btn-outline-custom" id="btnVirar">Virar</button>
        <button class="btn btn-solid" id="btnNextCard">Próximo</button>
      </div>`;
    mount.querySelector('#btnVirar').onclick = () => {
        mount.querySelector('#flashA').classList.toggle('d-none');
    };
    mount.querySelector('#btnNextCard').onclick = () => {
        cardIdx = (cardIdx + 1) % cards.length;
        mostrarCard();
    };
}

document.getElementById('btnQuiz').onclick = () => {
    runAi('quiz', {}, (res) => {
        quiz = res.dados?.questoes || [];
        quizIdx = 0;
        document.getElementById('estudoTitulo').textContent = 'Quiz do mapa';
        mostrarQuiz();
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEstudo')).show();
    });
};

function mostrarQuiz() {
    const mount = document.getElementById('estudoBody');
    if (!quiz.length) {
        mount.innerHTML = '<p class="text-muted">Não foi possível gerar o quiz.</p>';
        return;
    }
    const q = quiz[quizIdx];
    mount.innerHTML = `
      <p class="small text-muted">${quizIdx + 1}/${quiz.length}</p>
      <p class="fw-semibold">${escapeHtml(q.enunciado)}</p>
      ${(q.alternativas || [])
          .map((a, i) => `<button class="quiz-opt" data-i="${i}">${escapeHtml(a)}</button>`)
          .join('')}
      <p class="small text-muted mt-2 d-none" id="quizExp"></p>`;
    mount.querySelectorAll('.quiz-opt').forEach((btn) => {
        btn.onclick = async () => {
            const i = Number(btn.dataset.i);
            const acertou = i === q.correta;
            mount.querySelectorAll('.quiz-opt').forEach((b) => {
                const idx = Number(b.dataset.i);
                if (idx === q.correta) b.classList.add('ok');
                if (idx === i && !acertou) b.classList.add('bad');
            });
            const exp = mount.querySelector('#quizExp');
            exp.textContent = q.explicacao || '';
            exp.classList.remove('d-none');

            // Se errou a questão no mapa, envia para o Caderno de Erros Inteligente
            if (!acertou && window.StorageAdapter) {
                try {
                    const errosAtuais = (await window.StorageAdapter.getItem('mindly_caderno_erros_v2', [])) || [];
                    const novoErro = {
                        id: `quiz_err_${Date.now()}`,
                        materia: tituloInput.value || 'Geral',
                        enunciado: q.enunciado,
                        opcoes: q.alternativas || [],
                        correta: q.correta,
                        resolucao: q.explicacao || 'Revisão ativa a partir do mapa mental.',
                        tipoErro: 'Conteúdo',
                        criadoEm: Date.now(),
                        proximaRevisaoEm: Date.now() + 24 * 3600 * 1000,
                        revisoes: 0,
                        erros: 1
                    };
                    errosAtuais.push(novoErro);
                    await window.StorageAdapter.setItem('mindly_caderno_erros_v2', errosAtuais);
                } catch (_) {}
            }

            setTimeout(() => {
                quizIdx += 1;
                if (quizIdx < quiz.length) mostrarQuiz();
            }, 900);
        };
    });
}

document.getElementById('btnPresent').onclick = () => {
    presentOn = !presentOn;
    const order = ordemApresentacao(editor.getNodes());
    if (!presentOn) {
        editor.setPresentation(null, false);
        statusEl.textContent = 'Edição';
        return;
    }
    presentIdx = 0;
    editor.setPresentation(order[0], true);
    statusEl.textContent = 'Apresentação — ← → para navegar, Esc para sair';
};

document.addEventListener('keydown', (e) => {
    if (!presentOn) return;
    const order = ordemApresentacao(editor.getNodes());
    if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        presentIdx = Math.min(order.length - 1, presentIdx + 1);
        editor.setPresentation(order[presentIdx], true);
    } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        presentIdx = Math.max(0, presentIdx - 1);
        editor.setPresentation(order[presentIdx], true);
    } else if (e.key === 'Escape') {
        presentOn = false;
        editor.setPresentation(null, false);
        statusEl.textContent = 'Edição';
    }
});

if (somenteLeitura) {
    document.querySelectorAll('[data-edit-only]').forEach((el) => el.classList.add('d-none'));
    tituloInput.readOnly = true;
    statusEl.textContent = 'Modo leitura';
}

auth.currentUser && atualizarProgresso(editor.getNodes());

// Sanitização dinâmica contra XSS (MutationObserver)
if (window.MindlySecurity?.iniciarSanitizacaoDinamica) {
    window.MindlySecurity.iniciarSanitizacaoDinamica();
}

iniciarNextGen({
    editor,
    tituloInput,
    statusEl,
    runAi,
    mapaId,
    workspaceId: mapa.workspaceId || null,
    somenteLeitura
});

MindlySDK.emit('onSave', { mapaId });

// Sanitiza qualquer texto que entre no innerHTML (escape HTML)
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

window.addEventListener('mindlyThemeChanged', () => {
    if (editor?.atualizarTema) {
        editor.atualizarTema();
    } else {
        const nodes = editor.getNodes();
        editor.setNodes([...nodes]);
    }
});


// ─── Botões flutuantes no canvas do mapa ─────────────────────────────────────
(function () {
    const btnTema   = document.getElementById('btnTemaMapa');
    const iconeTema = document.getElementById('iconeTemaMapa');
    const textoTema = document.getElementById('textoTemaMapa');

    if (!btnTema) return; // não estamos em mapa.html

    const ICONES = { light: 'bi-sun-fill', dark: 'bi-moon-stars-fill', oled: 'bi-circle-fill' };
    const TEXTOS = { light: 'Claro',       dark: 'Escuro',             oled: 'OLED'           };

    function atualizarBotaoTema() {
        const tema = localStorage.getItem('theme') || 'light';
        if (iconeTema) iconeTema.className = `bi ${ICONES[tema] || 'bi-sun-fill'}`;
        if (textoTema) textoTema.textContent = TEXTOS[tema]  || 'Tema';
    }

    atualizarBotaoTema();

    btnTema.addEventListener('click', () => {
        const atual = document.documentElement.getAttribute('data-theme') || 'light';
        const proximo = atual === 'light' ? 'dark' : atual === 'dark' ? 'oled' : 'light';

        localStorage.setItem('theme', proximo);
        if (proximo === 'light') {
            document.documentElement.removeAttribute('data-theme');
        } else {
            document.documentElement.setAttribute('data-theme', proximo);
        }
        window.dispatchEvent(new CustomEvent('mindlyThemeChanged', { detail: proximo }));
        atualizarBotaoTema();
    });

    // Sincroniza o ícone quando o tema muda por outra via (ex: painel de configurações)
    window.addEventListener('mindlyThemeChanged', atualizarBotaoTema);
})();
