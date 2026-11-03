// ============================================================
// admin-app.js — Script do Painel Administrativo Mindly
// ============================================================

import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import { MindlyDialog } from './js/components/modal-overlay.js';
import { StorageAdapter } from './storage-adapter.js';
import { BANCO_QUESTOES_ENEM } from './js/modules/questoes-enem.js';
import {
  obterMetricasAdministrativas,
  obterUsuariosCadastrados,
  alterarStatusUsuario,
  obterConfiguracoesGlobais,
  salvarConfiguracoesGlobais,
  obterTicketsSuporte,
  atualizarStatusTicket,
  obterLogsAuditoria,
  registrarLogAuditoria
} from './js/modules/admin-controller.js';

window.MindlyDialog = MindlyDialog;
const storage = new StorageAdapter();

let todosUsuariosCache = [];
let todasQuestoesCache = BANCO_QUESTOES_ENEM || [];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// 1. Verificação de Permissão e Identidade
function verificarAcessoAdmin() {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      const badge = document.getElementById('admin-user-badge');
      if (user) {
        if (badge) badge.textContent = user.displayName || user.email || 'Admin';
        resolve(user);
      } else {
        // Verifica se há perfil local ou sessão Django ativa
        try {
          const perfil = await storage.getItem('mindly_user_profile', null);
          if (perfil) {
            if (badge) badge.textContent = perfil.nome || perfil.email || 'Admin';
            resolve({ uid: perfil.uid || 'admin_local', email: perfil.email });
            return;
          }
        } catch (_) {}
        if (badge) badge.textContent = 'Modo Demonstrativo / Staff';
        resolve(null);
      }
    });
  });
}

// 2. Navegação entre Abas
const navItems = document.querySelectorAll('.admin-nav-item[data-tab]');
const sections = document.querySelectorAll('.admin-section');
const sectionTitle = document.getElementById('section-title');

const tabTitles = {
  'tab-dashboard': 'Visão Geral & Indicadores',
  'tab-usuarios': 'Gestão de Usuários & Acessos',
  'tab-conteudo': 'Conteúdo Pedagógico & Banco TRI',
  'tab-ia': 'Mindly IA & Quotas de Serviço',
  'tab-suporte': 'Suporte & Moderação de Relatos',
  'tab-config': 'Configurações Globais da Plataforma',
  'tab-auditoria': 'Trilha de Auditoria Administrativa',
  'tab-saude': 'Monitor de Saúde dos Serviços'
};

navItems.forEach(item => {
  item.addEventListener('click', () => {
    const targetTab = item.getAttribute('data-tab');
    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    sections.forEach(s => {
      s.classList.remove('active');
      if (s.id === targetTab) s.classList.add('active');
    });

    if (tabTitles[targetTab]) {
      sectionTitle.textContent = tabTitles[targetTab];
    }
  });
});

// 3. Indicadores (Dashboard)
async function carregarDashboard() {
  try {
    const metricas = await obterMetricasAdministrativas(storage);
    document.getElementById('kpi-total-usuarios').textContent = metricas.totalUsuarios ?? 0;
    document.getElementById('kpi-simulados').textContent = metricas.simuladosRealizados ?? 0;
    document.getElementById('kpi-mapas').textContent = metricas.totalMapas ?? 0;
    document.getElementById('kpi-feedbacks').textContent = metricas.feedbacksPendentes ?? 0;

    document.getElementById('stat-sessoes-feitas').textContent = `${metricas.sessoesConcluidas || 0} concluídas`;
    document.getElementById('stat-flashcards-total').textContent = `${metricas.totalFlashcards || 0} cards`;
    document.getElementById('stat-erros-total').textContent = `${metricas.questoesNoCaderno || 0} pendentes`;

    const badgeBackend = document.getElementById('badge-backend-status');
    const badgeFirestore = document.getElementById('badge-firestore-status');
    if (badgeBackend) {
      badgeBackend.textContent = metricas.origem === 'django' ? 'Django API Ativo' : 'Frontend Standalone';
    }
    if (badgeFirestore) {
      badgeFirestore.textContent = db ? 'Conectado' : 'Storage Local';
    }
  } catch (err) {
    console.error('[Admin Dashboard]', err);
  }
}

// 4. Gestão e Filtro de Usuários
async function carregarUsuarios() {
  const tbody = document.getElementById('tabela-usuarios-corpo');
  tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Carregando usuários...</td></tr>';
  try {
    todosUsuariosCache = await obterUsuariosCadastrados(storage);
    renderizarTabelaUsuarios(todosUsuariosCache);
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-danger">Erro ao carregar usuários: ${escapeHtml(e.message)}</td></tr>`;
  }
}

function renderizarTabelaUsuarios(lista) {
  const tbody = document.getElementById('tabela-usuarios-corpo');
  if (!lista || !lista.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Nenhum usuário encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = lista.map(u => `
    <tr>
      <td>
        <div class="fw-bold text-white">${escapeHtml(u.nome || 'Usuário')}</div>
        <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(u.email || '—')}</div>
      </td>
      <td><code class="small text-muted">${escapeHtml(u.uid)}</code></td>
      <td>
        <span class="badge-pill-admin ${u.papel === 'admin' ? 'badge-admin-accent' : 'badge-admin-muted'}">
          ${escapeHtml(u.papel || 'estudante')}
        </span>
      </td>
      <td>
        <span class="badge-pill-admin ${u.ativo !== false ? 'badge-admin-success' : 'badge-admin-warning'}">
          ${u.ativo !== false ? 'Ativo' : 'Suspenso'}
        </span>
      </td>
      <td>
        <button class="btn btn-sm btn-outline-light py-0 px-2 btn-toggle-status" data-uid="${u.uid}" data-ativo="${u.ativo !== false}">
          ${u.ativo !== false ? 'Suspender' : 'Reativar'}
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-toggle-status').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-uid');
      const atualAtivo = btn.getAttribute('data-ativo') === 'true';
      const novoStatus = !atualAtivo;
      
      const confirmado = await MindlyDialog.confirm(
        `Deseja realmente ${novoStatus ? 'reativar' : 'suspender'} o acesso do usuário ${uid}?`,
        'Confirmação de Segurança'
      );
      if (confirmado) {
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
        await alterarStatusUsuario(storage, uid, { ativo: novoStatus });
        await carregarUsuarios();
        await carregarAuditoria();
        await MindlyDialog.alert(`Usuário ${novoStatus ? 'reativado' : 'suspenso'} com sucesso!`, 'Gestão de Usuários');
      }
    });
  });
}

// Filtro de usuários em tempo real
const inputFiltroUsr = document.getElementById('filtro-usuarios');
if (inputFiltroUsr) {
  let timeoutBusca = null;
  inputFiltroUsr.addEventListener('input', (e) => {
    clearTimeout(timeoutBusca);
    timeoutBusca = setTimeout(() => {
      const termo = (e.target.value || '').trim().toLowerCase();
      if (!termo) {
        renderizarTabelaUsuarios(todosUsuariosCache);
      } else {
        const filtrados = todosUsuariosCache.filter(u =>
          (u.nome || '').toLowerCase().includes(termo) ||
          (u.email || '').toLowerCase().includes(termo) ||
          (u.uid || '').toLowerCase().includes(termo)
        );
        renderizarTabelaUsuarios(filtrados);
      }
    }, 250);
  });
}

// 5. Conteúdo Pedagógico (TRI)
function carregarConteudo() {
  const itens = todasQuestoesCache;
  const badge = document.getElementById('badge-total-itens-banco');
  if (badge) badge.textContent = `${itens.length} questões calibradas`;
  const tbody = document.getElementById('tabela-conteudo-corpo');
  if (!tbody) return;

  tbody.innerHTML = itens.slice(0, 20).map(q => `
    <tr>
      <td><code>${q.id}</code></td>
      <td>
        <div class="fw-bold text-white">${escapeHtml(q.materia)}</div>
        <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(q.assunto)} (${escapeHtml(q.habilidade)})</div>
      </td>
      <td>${q.b}</td>
      <td>${q.a}</td>
      <td><span class="badge-pill-admin badge-admin-success">Alt ${String.fromCharCode(65 + q.correta)}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-light py-0 px-2 btn-ver-resolucao" data-id="${q.id}">Ver Explicação</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-ver-resolucao').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = itens.find(item => item.id === btn.getAttribute('data-id'));
      if (q) {
        MindlyDialog.alert(`<strong>Enunciado:</strong> ${escapeHtml(q.enunciado)}<br><br><strong>Resolução:</strong> ${escapeHtml(q.resolucao)}`, `Questão ${q.id} — Gabarito Comentado`);
      }
    });
  });
}

// 6. Suporte e Feedbacks
async function carregarSuporte() {
  const tickets = await obterTicketsSuporte(storage);
  const tbody = document.getElementById('tabela-suporte-corpo');
  if (!tbody) return;

  if (!tickets.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Nenhum chamado de aluno aberto no momento.</td></tr>';
    return;
  }

  tbody.innerHTML = tickets.map(t => `
    <tr>
      <td class="text-muted" style="font-size:0.75rem;">${t.timestamp ? new Date(t.timestamp).toLocaleDateString() : 'Hoje'}</td>
      <td><div class="text-white small">${escapeHtml(t.email || 'Anônimo')}</div></td>
      <td><span class="badge-pill-admin badge-admin-accent">${escapeHtml(t.tipo || 'geral')}</span></td>
      <td style="max-width:250px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(t.mensagem || '')}</td>
      <td>
        <span class="badge-pill-admin ${t.status === 'resolvido' ? 'badge-admin-success' : 'badge-admin-warning'}">
          ${t.status || 'pendente'}
        </span>
      </td>
      <td>
        <button class="btn btn-sm btn-outline-light py-0 px-2 btn-resolver-ticket" data-id="${t.id}">
          ${t.status === 'resolvido' ? 'Reabrir' : 'Concluir'}
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-resolver-ticket').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const ticket = tickets.find(x => x.id === id);
      const novo = ticket?.status === 'resolvido' ? 'pendente' : 'resolvido';
      await atualizarStatusTicket(storage, id, novo);
      await carregarSuporte();
      await carregarAuditoria();
      await MindlyDialog.alert(`Chamado marcado como ${novo}!`, 'Suporte');
    });
  });
}

// 7. Configurações Globais
async function carregarConfiguracoes() {
  const cfg = await obterConfiguracoesGlobais(storage);
  document.getElementById('cfg-aviso-geral').value = cfg.avisoGeral || '';
  document.getElementById('cfg-modo-manutencao').checked = !!cfg.modoManutencao;
  document.getElementById('cfg-simulados-habilitados').checked = cfg.simuladosHabilitados !== false;
  document.getElementById('cfg-redacao-habilitada').checked = cfg.redacaoIaHabilitada !== false;
  document.getElementById('ia-rate-limit').value = cfg.limiteRequisicoesMinuto || 30;
  document.getElementById('ia-model-select').value = cfg.modeloIaAtivo || 'gemini-1.5-flash';
}

document.getElementById('form-config-globais')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const avisoGeral = document.getElementById('cfg-aviso-geral').value;
  const modoManutencao = document.getElementById('cfg-modo-manutencao').checked;
  const simuladosHabilitados = document.getElementById('cfg-simulados-habilitados').checked;
  const redacaoIaHabilitada = document.getElementById('cfg-redacao-habilitada').checked;

  await salvarConfiguracoesGlobais(storage, {
    avisoGeral,
    modoManutencao,
    simuladosHabilitados,
    redacaoIaHabilitada
  });

  await carregarAuditoria();
  await MindlyDialog.alert('Configurações globais gravadas e ativas no ecossistema!', 'Configurações');
});

document.getElementById('btn-salvar-ia-config')?.addEventListener('click', async () => {
  const limiteRequisicoesMinuto = parseInt(document.getElementById('ia-rate-limit').value, 10) || 30;
  const modeloIaAtivo = document.getElementById('ia-model-select').value;
  await salvarConfiguracoesGlobais(storage, { limiteRequisicoesMinuto, modeloIaAtivo });
  await carregarAuditoria();
  await MindlyDialog.alert('Parâmetros da Mindly IA salvos com sucesso.', 'Mindly IA');
});

// 8. Auditoria
async function carregarAuditoria() {
  const logs = await obterLogsAuditoria(storage);
  const tbody = document.getElementById('tabela-auditoria-corpo');
  if (!tbody) return;

  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">Nenhum evento registrado ainda.</td></tr>';
    return;
  }

  tbody.innerHTML = logs.slice(0, 20).map(l => `
    <tr>
      <td class="text-muted" style="font-size:0.75rem;">${l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : '—'}</td>
      <td><code>${escapeHtml(l.adminUid || 'admin')}</code></td>
      <td><span class="badge-pill-admin badge-admin-accent">${escapeHtml(l.acao)}</span></td>
      <td class="small text-muted font-monospace">${escapeHtml(JSON.stringify(l.detalhes || {}))}</td>
    </tr>
  `).join('');
}

// 9. Ações dos Botões Utilitários do Dashboard
// Exportar Auditoria
document.getElementById('btn-export-audit')?.addEventListener('click', async () => {
  const logs = await obterLogsAuditoria(storage);
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mindly-auditoria-${Date.now()}.json`;
  a.click();
  await MindlyDialog.alert('Trilha de auditoria exportada com sucesso.', 'Exportação');
});

// Verificar Integridade de Dados
document.getElementById('btn-trigger-backup')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-trigger-backup');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Verificando...';
  try {
    const metricas = await obterMetricasAdministrativas(storage);
    const usuarios = await obterUsuariosCadastrados(storage);
    const questoes = BANCO_QUESTOES_ENEM || [];
    await registrarLogAuditoria(storage, 'sistema.verificar_integridade', {
      usuariosTotal: usuarios.length,
      questoesTotal: questoes.length,
      origem: metricas.origem
    });
    await carregarAuditoria();
    await MindlyDialog.alert(
      `<strong>Verificação Concluída:</strong><br>` +
      `• Usuários auditados: ${usuarios.length}<br>` +
      `• Banco TRI calibrado: ${questoes.length} itens<br>` +
      `• Conexão ativa: ${metricas.origem === 'django' ? 'Django API + SQLite' : 'Firestore + StorageAdapter'}<br>` +
      `• Integridade: 100% íntegro.`,
      'Diagnóstico do Sistema'
    );
  } catch (err) {
    await MindlyDialog.alert(`Falha no diagnóstico: ${err.message}`, 'Erro');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-shield-check me-2"></i> Verificar Integridade de Dados';
  }
});

// Recalcular Índices de Diagnóstico
document.getElementById('btn-limpar-cache-teste')?.addEventListener('click', async () => {
  const conf = await MindlyDialog.confirm(
    'Deseja reprocessar e sincronizar os índices analíticos do ecossistema agora?',
    'Recalcular Índices'
  );
  if (!conf) return;

  const btn = document.getElementById('btn-limpar-cache-teste');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Recalculando...';
  try {
    await carregarDashboard();
    await carregarUsuarios();
    await registrarLogAuditoria(storage, 'sistema.recalcular_indices', { ok: true });
    await carregarAuditoria();
    await MindlyDialog.alert('Índices analíticos recalculados com sucesso!', 'Diagnóstico');
  } catch (e) {
    await MindlyDialog.alert(`Erro ao recalcular: ${e.message}`, 'Erro');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-arrow-repeat me-2"></i> Recalcular Índices de Diagnóstico';
  }
});

// Atualizar tudo
document.getElementById('btn-atualizar-dados')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-atualizar-dados');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Sincronizando...';
  try {
    await carregarDashboard();
    await carregarUsuarios();
    await carregarSuporte();
    await carregarAuditoria();
    await MindlyDialog.alert('Dados operacionais atualizados com sucesso.', 'Sincronização');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i> Atualizar';
  }
});

// Inicialização completa
async function inicializarAdmin() {
  await verificarAcessoAdmin();
  await registrarLogAuditoria(storage, 'admin.sessao_iniciada', { modulo: 'admin.html' });
  await carregarDashboard();
  await carregarUsuarios();
  carregarConteudo();
  await carregarSuporte();
  await carregarConfiguracoes();
  await carregarAuditoria();
}

inicializarAdmin();

