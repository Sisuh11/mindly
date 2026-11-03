// ============================================================
// mapas-next.js — agentes, multimodal, export pro, plugins, clipper
// ============================================================

import { adicionarFilho, raiz, resumoMapa, treeFromGemini } from './mapas-tree.js';
import { MindlyDialog } from './js/components/modal-overlay.js';
import { arquivoParaInline, chamarGemini } from './mapas-ai.js';
import {
    aplicarClustersIa,
    aplicarSentimentoIa,
    anexarPesquisa,
    clusterLocal,
    duplicatasLocais,
    sentimentoLocal,
    urlImagemNo
} from './mapas-agentes.js';
import {
    exportarArquiteturaGit,
    exportarKanban,
    exportarPptx,
    gitTreeToNodes,
    importarRepoGit,
    superPromptLocal
} from './mapas-export-pro.js';
import { baixarTexto } from './mapas-export.js';
import { MindlySDK } from './mindly-plugins.js';
import { registrarAuditoria } from './mapas-workspaces.js';

export function iniciarNextGen({ editor, tituloInput, statusEl, runAi, mapaId, workspaceId, somenteLeitura }) {
    if (somenteLeitura) return;

    function nodes() {
        return editor.getNodes();
    }

    document.getElementById('btnCluster')?.addEventListener('click', async () => {
        const listaNos = nodes()
            .map((n) => `${n.id}:${n.label}`)
            .join(' | ');
        statusEl.textContent = 'Agrupando…';
        try {
            const res = await chamarGemini('cluster', {
                mapaResumo: resumoMapa(nodes(), tituloInput.value),
                listaNos
            });
            const clustered = res.dados?.clusters?.length
                ? aplicarClustersIa(nodes(), res.dados.clusters)
                : clusterLocal(nodes());
            editor.setNodes(clustered, { relayout: true });
            statusEl.textContent = 'Clusters aplicados';
        } catch {
            editor.setNodes(clusterLocal(nodes()), { relayout: true });
            statusEl.textContent = 'Cluster local aplicado';
        }
    });

    document.getElementById('btnDup')?.addEventListener('click', async () => {
        const local = duplicatasLocais(nodes());
        try {
            const res = await chamarGemini('duplicates', {
                mapaResumo: resumoMapa(nodes(), tituloInput.value)
            });
            const d = res.dados || local;
            mostrarRelatorio('Duplicatas e contradições', d);
        } catch {
            mostrarRelatorio('Duplicatas (local)', local);
        }
    });

    document.getElementById('btnResearch')?.addEventListener('click', async () => {
        const sel = nodes().find((n) => n.id === editor.getSelectedId());
        const topico = await MindlyDialog.prompt('Conceito para pesquisar (Wikipedia + Gemini):', sel?.label || '', 'Pesquisar Conceito');
        if (!topico) return;
        runAi('research', { topico }, (res) => {
            const parent = sel?.id || raiz(nodes())?.id;
            let next = nodes();
            if (res.dados?.fatos) next = anexarPesquisa(next, parent, res.dados);
            else if (res.dados?.root) {
                const extra = treeFromGemini(res.dados, topico);
                extra.nodes.forEach((n, i) => {
                    if (i === 0) return;
                    if (!n.parentId) n.parentId = parent;
                });
                next = [...next, ...extra.nodes.filter((_, i) => i > 0)];
            }
            editor.setNodes(next);
            const fontes = (res.fontes || []).join('\n');
            if (fontes) MindlyDialog.alert(`Fontes consultadas:\n${fontes}`, 'Fontes da Pesquisa');
        });
    });

    document.getElementById('btnImgNo')?.addEventListener('click', () => {
        const id = editor.getSelectedId();
        if (!id) { MindlyDialog.alert('Selecione um nó antes de continuar.', 'Nenhum nó selecionado'); return; }
        editor.setNodes(
            nodes().map((n) => (n.id === id ? { ...n, imageUrl: urlImagemNo(n.label) } : n))
        );
        statusEl.textContent = 'Imagem sugerida no nó';
    });

    document.getElementById('btnTom')?.addEventListener('click', async () => {
        try {
            const res = await chamarGemini('sentiment', {
                mapaResumo: resumoMapa(nodes(), tituloInput.value)
            });
            editor.setNodes(aplicarSentimentoIa(nodes(), res.dados?.nos));
        } catch {
            editor.setNodes(sentimentoLocal(nodes()));
        }
        statusEl.textContent = 'Tom aplicado';
    });

    let rec = null;
    document.getElementById('btnAudio')?.addEventListener('click', () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) return MindlyDialog.alert('Este navegador não tem Web Speech API. Use Chrome.', 'Navegador incompatível');
        if (rec) {
            rec.stop();
            rec = null;
            statusEl.textContent = 'Áudio parado';
            return;
        }
        rec = new SR();
        rec.lang = 'pt-BR';
        rec.continuous = true;
        rec.interimResults = true;
        let buffer = '';
        rec.onresult = (ev) => {
            let finalTxt = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                if (ev.results[i].isFinal) finalTxt += ev.results[i][0].transcript;
            }
            if (!finalTxt.trim()) return;
            buffer += ` ${finalTxt.trim()}`;
            const frases = buffer.split(/[.!?]\s+/).filter((s) => s.trim().length > 3);
            if (frases.length) {
                const last = frases.pop();
                buffer = last || '';
                const parent = editor.getSelectedId() || raiz(nodes())?.id;
                frases.forEach((f) => {
                    const r = adicionarFilho(editor.getNodes(), parent, f.trim().slice(0, 80));
                    editor.setNodes(r.nodes);
                    editor.select(r.novo.id);
                });
            }
            statusEl.textContent = 'Ouvindo…';
        };
        rec.onerror = () => {
            rec = null;
        };
        rec.start();
        statusEl.textContent = 'Ouvindo (clique de novo para parar)';
    });

    let camStream = null;
    document.getElementById('btnFoco')?.addEventListener('click', async () => {
        const box = document.getElementById('focoBox');
        const video = document.getElementById('focoVideo');
        const lbl = document.getElementById('focoLabel');
        if (camStream) {
            camStream.getTracks().forEach((t) => t.stop());
            camStream = null;
            box.classList.add('d-none');
            statusEl.textContent = 'Câmera desligada';
            return;
        }
        const ok = await MindlyDialog.confirm(
            'Modo presença: a câmera fica visível nesta página e só detecta se há um rosto. Nada é enviado a servidor nem há rastreio ocular oculto.',
            'Ativar Modo Presença'
        );
        if (!ok) return;
        try {
            camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            video.srcObject = camStream;
            await video.play();
            box.classList.remove('d-none');
            const Detector = window.FaceDetector;
            const det = Detector ? new Detector({ fastMode: true }) : null;
            const tick = async () => {
                if (!camStream) return;
                if (det) {
                    try {
                        const faces = await det.detect(video);
                        lbl.textContent = faces.length ? 'Presença: foco na tela' : 'Presença: sem rosto';
                    } catch {
                        lbl.textContent = 'Presença: câmera ativa';
                    }
                } else {
                    lbl.textContent = 'Presença: câmera ativa (FaceDetector indisponível)';
                }
                requestAnimationFrame(tick);
            };
            tick();
        } catch {
            MindlyDialog.alert('Câmera recusada ou indisponível.', 'Permissão de Câmera');
        }
    });

    const hwCanvas = document.getElementById('hwCanvas');
    const hwPanel = document.getElementById('hwPanel');
    let drawing = false;
    if (hwCanvas) {
        const ctx = hwCanvas.getContext('2d');
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        const pos = (e) => {
            const r = hwCanvas.getBoundingClientRect();
            const p = e.touches ? e.touches[0] : e;
            return { x: p.clientX - r.left, y: p.clientY - r.top };
        };
        const start = (e) => {
            drawing = true;
            const p = pos(e);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            e.preventDefault();
        };
        const move = (e) => {
            if (!drawing) return;
            const p = pos(e);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            e.preventDefault();
        };
        const end = () => {
            drawing = false;
        };
        hwCanvas.addEventListener('pointerdown', start);
        hwCanvas.addEventListener('pointermove', move);
        hwCanvas.addEventListener('pointerup', end);
        hwCanvas.addEventListener('touchstart', start, { passive: false });
        hwCanvas.addEventListener('touchmove', move, { passive: false });
        hwCanvas.addEventListener('touchend', end);
    }

    document.getElementById('btnHw')?.addEventListener('click', () => {
        hwPanel.classList.toggle('d-none');
    });
    document.getElementById('btnHwClear')?.addEventListener('click', () => {
        const ctx = hwCanvas.getContext('2d');
        ctx.clearRect(0, 0, hwCanvas.width, hwCanvas.height);
    });
    document.getElementById('btnHwSend')?.addEventListener('click', async () => {
        const blob = await new Promise((resolve) => hwCanvas.toBlob(resolve, 'image/png'));
        const file = new File([blob], 'handwriting.png', { type: 'image/png' });
        const image = await arquivoParaInline(file);
        runAi('handwriting', { image, topico: 'escrita à mão' }, (res) => {
            if (!res.dados) return MindlyDialog.alert('Não foi possível ler a escrita.', 'Erro de OCR');
            const gerado = treeFromGemini(res.dados, 'Manuscrito');
            editor.setNodes(gerado.nodes, { relayout: true });
            tituloInput.value = gerado.titulo;
            hwPanel.classList.add('d-none');
        });
    });

    document.getElementById('btnKanban')?.addEventListener('click', () => {
        exportarKanban(nodes(), tituloInput.value);
    });
    document.getElementById('btnPptx')?.addEventListener('click', () => {
        exportarPptx(nodes(), tituloInput.value).catch((e) => MindlyDialog.alert(e.message, 'Erro na exportação'));
    });
    document.getElementById('btnSuper')?.addEventListener('click', async () => {
        const local = superPromptLocal(nodes(), tituloInput.value);
        try {
            const res = await chamarGemini('superPrompt', {
                mapaResumo: resumoMapa(nodes(), tituloInput.value)
            });
            const txt = res.texto || local;
            baixarTexto('super-prompt.md', txt, 'text/markdown;charset=utf-8');
            await navigator.clipboard.writeText(txt);
            statusEl.textContent = 'Super prompt copiado';
        } catch {
            baixarTexto('super-prompt.md', local, 'text/markdown;charset=utf-8');
            await navigator.clipboard.writeText(local);
            statusEl.textContent = 'Super prompt local copiado';
        }
    });
    document.getElementById('btnGitIn')?.addEventListener('click', async () => {
        const url = await MindlyDialog.prompt('URL pública do repositório GitHub ou GitLab:', '', 'Importar Repositório Git');
        if (!url) return;
        const token = await MindlyDialog.prompt('Token de acesso (opcional, somente leitura, fica só nesta sessão):', '', 'Token Opcional') || '';
        try {
            const { titulo, tree } = await importarRepoGit(url, token);
            editor.setNodes(gitTreeToNodes(tree, titulo), { relayout: true });
            tituloInput.value = titulo;
            statusEl.textContent = 'Arquitetura importada';
        } catch (e) {
            MindlyDialog.alert(e.message, 'Erro ao importar repositório');
        }
    });
    document.getElementById('btnGitOut')?.addEventListener('click', () => {
        exportarArquiteturaGit(nodes(), tituloInput.value);
    });

    const pluginMenu = document.getElementById('pluginActions');
    function renderPlugins() {
        if (!pluginMenu) return;
        pluginMenu.textContent = ''; pluginMenu.innerHTML = MindlySDK.listActions()
            .map((a) => `<li><button class="dropdown-item" data-plug="${a.id}">${a.label}</button></li>`)
            .join('');
        pluginMenu.querySelectorAll('[data-plug]').forEach((btn) => {
            btn.onclick = () => {
                const def = MindlySDK.listActions().find((x) => x.id === btn.dataset.plug);
                def?.run({
                    getNodes: () => editor.getNodes(),
                    setNodes: (n) => editor.setNodes(n),
                    getSelectedId: () => editor.getSelectedId()
                });
            };
        });
    }
    renderPlugins();
    window.addEventListener('mindly-plugin-action', renderPlugins);

    MindlySDK.on('onNodesChange', () => {});
    const orig = editor.setNodes;
    // clipper inbox
    const drainClips = () => {
        try {
            const raw = localStorage.getItem('mindly_clip_queue');
            if (!raw) return;
            const items = JSON.parse(raw);
            if (!Array.isArray(items) || !items.length) return;
            localStorage.removeItem('mindly_clip_queue');
            let next = nodes();
            const parent = editor.getSelectedId() || raiz(next)?.id;
            items.forEach((it) => {
                const label = String(it.text || it.url || 'clip').slice(0, 80);
                const r = adicionarFilho(next, parent, label);
                next = r.nodes;
                if (it.url) {
                    next = next.map((n) => (n.id === r.novo.id ? { ...n, sourceUrl: it.url } : n));
                }
            });
            editor.setNodes(next);
            statusEl.textContent = 'Clips da extensão adicionados';
        } catch {
            /* ignore */
        }
    };
    drainClips();
    window.addEventListener('storage', drainClips);
    setInterval(drainClips, 4000);

    if (workspaceId) {
        registrarAuditoria(workspaceId, 'map.open', { mapaId }).catch(() => {});
    }

    void orig;
}

function mostrarRelatorio(titulo, dados) {
    const dups = (dados.duplicatas || []).map((x) => `• ${x.motivo}`).join('\n');
    const cons = (dados.contradicoes || []).map((x) => `• ${x.motivo}`).join('\n');
    MindlyDialog.alert(`${titulo}\n\nDuplicatas:\n${dups || 'nenhuma'}\n\nContradições:\n${cons || 'nenhuma'}`, 'Auditoria do Mapa');
}
