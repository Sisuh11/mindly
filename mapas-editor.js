// ============================================================
// mapas-editor.js — vis-network: zoom, pan, drag e atalhos
// ============================================================

import {
    adicionarFilho,
    adicionarIrmao,
    layoutArvore,
    raiz,
    removerNo
} from './mapas-tree.js';
import { MindlyDialog } from './js/components/modal-overlay.js';


export function criarRede(container, onChange, opcoes = {}) {
    const somenteLeitura = !!opcoes.somenteLeitura;
    const nodesDS = new vis.DataSet([]);
    const edgesDS = new vis.DataSet([]);
    
    function checarTemaEscuro() {
        const tema = document.documentElement.getAttribute('data-theme');
        return tema === 'dark' || tema === 'oled';
    }

    let isDark = checarTemaEscuro();

    const network = new vis.Network(
        container,
        { nodes: nodesDS, edges: edgesDS },
        {
            autoResize: true,
            interaction: {
                hover: true,
                dragNodes: !somenteLeitura,
                dragView: true,
                zoomView: true,
                multiselect: false,
                navigationButtons: false,
                keyboard: false
            },
            physics: false,
            layout: { improvedLayout: false },
            nodes: {
                shape: 'box',
                margin: 12,
                font: {
                    face: 'Plus Jakarta Sans',
                    size: 15,
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    bold: { color: isDark ? '#FFFFFF' : '#0F172A' }
                },
                borderWidth: 2,
                shadow: isDark ? { enabled: true, color: 'rgba(0,0,0,0.6)', size: 6, x: 0, y: 3 } : false,
                widthConstraint: { maximum: 220 }
            },
            edges: {
                color: { color: isDark ? '#64748B' : '#94A3B8', highlight: '#FF5A36' },
                width: 2,
                smooth: { type: 'cubicBezier', forceDirection: 'horizontal', roundness: 0.35 },
                arrows: { to: { enabled: false } }
            }
        }
    );

    let nodes = [];
    let selectedId = null;
    let skipDragSave = false;

    function visNode(n) {
        isDark = checarTemaEscuro();
        const corBase = n.color || '#FF5A36';
        const base = {
            id: n.id,
            label: n.label,
            x: n.x || 0,
            y: n.y || 0,
            color: {
                background: isDark ? hexMixWithDark(corBase, 0.45) : hexAlpha(corBase, 0.12),
                border: corBase,
                highlight: {
                    background: isDark ? hexMixWithDark(corBase, 0.65) : hexAlpha(corBase, 0.28),
                    border: '#FFFFFF'
                },
                hover: {
                    background: isDark ? hexMixWithDark(corBase, 0.55) : hexAlpha(corBase, 0.20),
                    border: corBase
                }
            },
            borderWidth: n.done ? 3 : 2,
            font: {
                color: isDark ? '#F8FAFC' : '#0F172A',
                face: 'Plus Jakarta Sans',
                size: 15,
                strokeWidth: isDark ? 2 : 0,
                strokeColor: isDark ? '#090D14' : 'transparent'
            },
            opacity: n.done ? 0.75 : 1,
            shape: n.imageUrl ? 'image' : 'box',
            image: n.imageUrl || undefined,
            size: n.imageUrl ? 36 : undefined
        };
        return base;
    }

    function syncVis() {
        const visNodes = nodes.map(visNode);
        const visEdges = nodes
            .filter((n) => n.parentId)
            .map((n) => ({ id: `${n.parentId}__${n.id}`, from: n.parentId, to: n.id }));
        nodesDS.clear();
        edgesDS.clear();
        nodesDS.add(visNodes);
        edgesDS.add(visEdges);
    }

    function emit() {
        onChange?.(nodes, selectedId);
    }

    function setNodes(next, opts = {}) {
        nodes = opts.relayout ? layoutArvore(next) : next;
        syncVis();
        if (selectedId && !nodes.some((n) => n.id === selectedId)) {
            selectedId = raiz(nodes)?.id || null;
        }
        if (selectedId) network.selectNodes([selectedId]);
        emit();
    }

    network.on('click', (params) => {
        selectedId = params.nodes[0] || selectedId;
        emit();
    });

    network.on('doubleClick', (params) => {
        const id = params.nodes[0];
        if (id) renamePrompt(id);
    });

    network.on('dragEnd', (params) => {
        if (skipDragSave || !params.nodes.length) return;
        params.nodes.forEach((id) => {
            const pos = network.getPositions([id])[id];
            nodes = nodes.map((n) => (n.id === id ? { ...n, x: pos.x, y: pos.y } : n));
        });
        emit();
    });

    async function renamePrompt(id) {
        const n = nodes.find((x) => x.id === id);
        if (!n) return;
        const label = await MindlyDialog.prompt('Digite o novo nome do tópico:', n.label, 'Renomear Tópico');
        if (label && label.trim()) {
            setNodes(nodes.map((x) => (x.id === id ? { ...x, label: label.trim() } : x)));
        }
    }


    function addChild() {
        const parent = selectedId || raiz(nodes)?.id;
        if (!parent) return;
        const { nodes: next, novo } = adicionarFilho(nodes, parent);
        selectedId = novo.id;
        setNodes(next);
    }

    function addSibling() {
        const id = selectedId || raiz(nodes)?.id;
        if (!id) return;
        const { nodes: next, novo } = adicionarIrmao(nodes, id);
        selectedId = novo.id;
        setNodes(next);
    }

    function removeSelected() {
        if (!selectedId) return;
        const r = raiz(nodes);
        if (r && r.id === selectedId) return;
        const next = removerNo(nodes, selectedId);
        selectedId = raiz(next)?.id || null;
        setNodes(next);
    }

    function onKey(e) {
        if (somenteLeitura) return;
        const tag = (e.target && e.target.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target.isContentEditable) return;
        if (e.key === 'Tab') {
            e.preventDefault();
            addChild();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            addSibling();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            removeSelected();
        } else if (e.key === 'F2') {
            e.preventDefault();
            if (selectedId) renamePrompt(selectedId);
        }
    }

    document.addEventListener('keydown', onKey);

    return {
        setNodes,
        getNodes: () => nodes,
        getSelectedId: () => selectedId,
        select(id) {
            selectedId = id;
            if (id) network.selectNodes([id]);
            emit();
        },
        addChild,
        addSibling,
        removeSelected,
        renameSelected(label) {
            if (!selectedId) return;
            if (typeof label === 'string' && label.trim()) {
                setNodes(nodes.map((x) => (x.id === selectedId ? { ...x, label: label.trim() } : x)));
                return;
            }
            renamePrompt(selectedId);
        },
        relayout() {
            setNodes(nodes, { relayout: true });
            network.fit({ animation: { duration: 400, easingFunction: 'easeInOutQuad' } });
        },
        fit() {
            network.fit({ animation: { duration: 300, easingFunction: 'easeInOutQuad' } });
        },
        focus(id) {
            if (!id) return;
            selectedId = id;
            network.selectNodes([id]);
            network.focus(id, { scale: 1.15, animation: true });
            emit();
        },
        getCanvas() {
            return container.querySelector('canvas');
        },
        setPresentation(activeId, dimOthers) {
            const updates = nodes.map((n) => ({
                id: n.id,
                opacity: !dimOthers || n.id === activeId ? 1 : 0.18
            }));
            nodesDS.update(updates);
            if (activeId) this.focus(activeId);
        },
        atualizarTema() {
            isDark = checarTemaEscuro();
            network.setOptions({
                nodes: {
                    font: {
                        color: isDark ? '#FFFFFF' : '#0F172A',
                        bold: { color: isDark ? '#FFFFFF' : '#0F172A' }
                    },
                    shadow: isDark ? { enabled: true, color: 'rgba(0,0,0,0.6)', size: 6, x: 0, y: 3 } : false
                },
                edges: {
                    color: { color: isDark ? '#64748B' : '#94A3B8', highlight: '#FF5A36' }
                }
            });
            syncVis();
        },
        destroy() {
            document.removeEventListener('keydown', onKey);
            network.destroy();
        }
    };
}

function hexMixWithDark(hex, factor = 0.4) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    // Mistura com fundo escuro elegante (#111722: r=17, g=23, b=34)
    const bgR = 17, bgG = 23, bgB = 34;
    const finR = Math.round(r * factor + bgR * (1 - factor));
    const finG = Math.round(g * factor + bgG * (1 - factor));
    const finB = Math.round(b * factor + bgB * (1 - factor));
    return `rgb(${finR},${finG},${finB})`;
}

function hexAlpha(hex, a) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r},${g},${b},${a})`;
}

// Cursor de edição simultânea
export function adicionarCursor(network, userName, nodeId) {
    const nodesDS = network.body?.data?.nodes;
    if (!nodesDS) return;
    const node = nodesDS.get(nodeId);
    if (!node) return;
    const originalLabel = node.label || '';
    const cleanLabel = String(originalLabel).replace(' (editando: .*)', '');
    nodesDS.update({ id: nodeId, label: `${cleanLabel} (editando: ${userName || 'outro'})` });
    setTimeout(() => nodesDS.update({ id: nodeId, label: cleanLabel }), 3000);
}
