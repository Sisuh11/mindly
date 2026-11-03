// ============================================================
// mapas-lista.js — biblioteca de mapas + templates
// ============================================================

import { protegerRota } from './auth.js';
import {
    clonarMapa,
    criarMapa,
    excluirMapa,
    listarMeusMapas,
    listarTemplatesPublicos,
    publicarTemplate
} from './mapas-store.js';
import { TEMPLATES_COMUNIDADE, treeFromGemini } from './mapas-tree.js';
import { arquivoParaInline, chamarGemini } from './mapas-ai.js';
import { MindlyDialog } from './js/components/modal-overlay.js';


await protegerRota();

const listaEl = document.getElementById('listaMapas');
const emptyEl = document.getElementById('emptyMapas');
const tplEl = document.getElementById('listaTemplates');
const statusEl = document.getElementById('statusLista');
let mapasDisponiveis = [];

function toast(msg, isError) {
    statusEl.textContent = msg;
    statusEl.classList.toggle('text-danger', !!isError);
}

function cardMapa(m) {
    const atualizado = m.updatedAt?.toDate ? m.updatedAt.toDate().toLocaleString('pt-BR') : 'agora';
    const nos = (m.nodes || []).length;
    return `
      <div class="col-md-6 col-lg-4">
        <div class="card-premium p-3 h-100 d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <h3 class="h6 fw-bold mb-0">${escapeHtml(m.titulo || 'Sem título')}</h3>
            ${m.isPublic ? '<span class="badge bg-success-subtle text-success">Público</span>' : ''}
          </div>
          <p class="text-muted small mb-3">${nos} tópicos · ${escapeHtml(atualizado)}</p>
          <div class="mt-auto d-flex gap-2">
            <a class="btn btn-solid btn-sm flex-grow-1" href="mapa.html?id=${encodeURIComponent(m.id)}">Abrir</a>
            <button class="btn btn-outline-custom btn-sm" data-del="${m.id}" title="Excluir"><i class="bi bi-trash"></i></button>
          </div>
        </div>
      </div>`;
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

async function recarregar() {
    toast('Carregando mapas…');
    try {
        const mapas = await listarMeusMapas();
        mapasDisponiveis = mapas;
        if (!mapas.length) {
            listaEl.innerHTML = '';
            emptyEl.classList.remove('d-none');
        } else {
            emptyEl.classList.add('d-none');
            listaEl.innerHTML = mapas.map(cardMapa).join('');
        }
        toast(`${mapas.length} mapa(s) na sua conta.`);
    } catch (err) {
        // Diferencia erro de permissão (regras Firestore não publicadas)
        // de outros erros (rede, sessão expirada)
        if (err.code === 'permission-denied') {
            toast(
                '\u26a0\ufe0f Sem permissão para carregar os mapas. ' +
                'As regras de segurança do Firestore precisam ser publicadas. ' +
                'Seus mapas offline estão preservados.',
                true
            );
            // Exibe mapas do cache offline mesmo sem acesso ao Firestore
            const { idbListarMapas } = await import('./mapas-offline.js');
            const locais = await idbListarMapas().catch(() => []);
            const uid = (await import('./firebase-config.js')).auth.currentUser?.uid;
            const meusMaps = locais.filter(m => !uid || m.ownerUid === uid || m.dirty);
            if (meusMaps.length > 0) {
                emptyEl.classList.add('d-none');
                listaEl.innerHTML = meusMaps.map(cardMapa).join('');
                mapasDisponiveis = meusMaps;
                toast(`${meusMaps.length} mapa(s) carregado(s) do armazenamento local (offline).`);
            } else {
                listaEl.innerHTML = '';
                emptyEl.classList.remove('d-none');
            }
        } else if (err.message?.includes('Sessão expirada') || err.message?.includes('login')) {
            toast('\u26a0\ufe0f Sessão expirada. Recarregue a página e faça login novamente.', true);
        } else {
            toast(err.message || 'Não foi possível listar. Verifique sua conexão.', true);
        }
    }
}

let modalTemplate = null;
document.getElementById('btnAdicionarTemplate').addEventListener('click', () => {
    const select = document.getElementById('selectMapaTemplate');
    if (!mapasDisponiveis.length) {
        toast('Crie ou abra um mapa antes de publicar um template.', true);
        return;
    }
    select.innerHTML = mapasDisponiveis
        .map((mapa) => `<option value="${escapeHtml(mapa.id)}">${escapeHtml(mapa.titulo || 'Sem título')}</option>`)
        .join('');
    const mapa = mapasDisponiveis[0];
    document.getElementById('inputTituloTemplate').value = mapa.titulo || '';
    document.getElementById('inputAreaTemplate').value = mapa.area || '';
    document.getElementById('inputDescricaoTemplate').value = mapa.descricao || '';
    modalTemplate = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalTemplate'));
    modalTemplate.show();
});

document.getElementById('formTemplate').addEventListener('submit', async (event) => {
    event.preventDefault();
    const mapa = mapasDisponiveis.find((item) => item.id === document.getElementById('selectMapaTemplate').value);
    const submit = event.currentTarget.querySelector('button[type="submit"]');
    if (!mapa) return;
    submit.disabled = true;
    try {
        await publicarTemplate(mapa, {
            titulo: document.getElementById('inputTituloTemplate').value,
            area: document.getElementById('inputAreaTemplate').value,
            descricao: document.getElementById('inputDescricaoTemplate').value
        });
        modalTemplate.hide();
        toast('Template publicado na comunidade.');
        listarTemplatesPublicos().then(renderTemplates).catch(() => {});
    } catch (err) {
        toast(err.message || 'Não foi possível publicar o template.', true);
    } finally {
        submit.disabled = false;
    }
});

listaEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    const confirmed = await MindlyDialog.confirm(
        'Tem certeza que deseja excluir permanentemente este mapa mental?',
        'Excluir Mapa',
        { confirmText: 'Excluir', danger: true }
    );
    if (!confirmed) return;
    try {
        await excluirMapa(btn.getAttribute('data-del'));
        await recarregar();
        MindlyDialog.toast('Mapa excluído com sucesso.');
    } catch (err) {
        toast(err.message, true);
    }
});


document.getElementById('btnNovoMapa').addEventListener('click', async () => {
    const btn = document.getElementById('btnNovoMapa');
    btn.disabled = true;
    try {
        const wsParam = new URLSearchParams(location.search).get('ws') || null;
        const id = await criarMapa({ titulo: 'Meu mapa mental', workspaceId: wsParam });
        window.location.href = `mapa.html?id=${encodeURIComponent(id)}`;
    } catch (err) {
        toast(err.message || 'Não foi possível criar o mapa.', true);
        btn.disabled = false;
    }
});

document.getElementById('btnBrainstorm').addEventListener('click', () => {
    document.getElementById('inputBrainstorm').focus();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalIa')).show();
    document.querySelector('[data-ia-tab="brainstorm"]').click();
});

document.querySelectorAll('[data-ia-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('[data-ia-panel]').forEach((p) => p.classList.add('d-none'));
        document.querySelector(`[data-ia-panel="${btn.dataset.iaTab}"]`).classList.remove('d-none');
    });
});

document.getElementById('formBrainstorm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const topico = document.getElementById('inputBrainstorm').value.trim();
    if (!topico) return;
    await gerarEAbrir('brainstorm', { topico }, topico);
});

document.getElementById('formTexto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = document.getElementById('inputTexto').value.trim();
    if (!texto) return;
    await gerarEAbrir('textToMap', { texto, topico: texto }, 'Notas convertidas');
});

document.getElementById('formImagem').addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('inputImagem').files[0];
    if (!file) return;
    const image = await arquivoParaInline(file);
    await gerarEAbrir('imageToMap', { image, topico: file.name }, 'Mapa da lousa');
});

async function gerarEAbrir(action, payload, fallbackTitle) {
    const btn = document.getElementById('statusIa');
    btn.textContent = 'Gerando com a Gemini…';
    try {
        const res = await chamarGemini(action, payload);
        const dados = res.dados;
        if (!dados) throw new Error('A IA não devolveu JSON de mapa. Tente de novo.');
        const gerado = treeFromGemini(dados, fallbackTitle);
        const id = await criarMapa({ titulo: gerado.titulo, nodes: gerado.nodes });
        window.location.href = `mapa.html?id=${encodeURIComponent(id)}`;
    } catch (err) {
        btn.textContent = err.message;
        btn.classList.add('text-danger');
    }
}

function renderTemplates(extras = []) {
    const locais = TEMPLATES_COMUNIDADE.map((t) => ({
        ...t,
        fonte: 'local'
    }));
    const remotos = extras.map((t) => ({
        id: t.id,
        titulo: t.titulo,
        descricao: 'Template público da comunidade',
        area: 'Comunidade',
        nodes: t.nodes,
        fonte: 'remoto'
    }));
    const all = [...locais, ...remotos];
    tplEl.innerHTML = all
        .map(
            (t) => `
        <div class="col-md-4">
          <div class="card-premium p-3 h-100 template-card" data-tpl="${t.id}" data-fonte="${t.fonte}">
            <span class="badge bg-primary bg-opacity-10 text-primary mb-2">${escapeHtml(t.area || 'Geral')}</span>
            <h3 class="h6 fw-bold">${escapeHtml(t.titulo)}</h3>
            <p class="text-muted small mb-0">${escapeHtml(t.descricao || '')}</p>
          </div>
        </div>`
        )
        .join('');

    tplEl.querySelectorAll('[data-tpl]').forEach((el) => {
        el.addEventListener('click', async () => {
            const id = el.getAttribute('data-tpl');
            const fonte = el.getAttribute('data-fonte');
            const tpl =
                fonte === 'remoto'
                    ? extras.find((x) => x.id === id)
                    : TEMPLATES_COMUNIDADE.find((x) => x.id === id);
            if (!tpl) return;
            const novoId = await clonarMapa(tpl, tpl.titulo);
            window.location.href = `mapa.html?id=${encodeURIComponent(novoId)}`;
        });
    });
}

renderTemplates();
listarTemplatesPublicos().then(renderTemplates).catch(() => {});
recarregar();
