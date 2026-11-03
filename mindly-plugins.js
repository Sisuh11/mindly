// ============================================================
// mindly-plugins.js — SDK interno de plugins e ações no mapa
// ============================================================

const hooks = {
    onNodesChange: [],
    onSelect: [],
    onSave: []
};

const actions = [];

export const MindlySDK = {
    version: '1.0.0',
    registerAction(def) {
        if (!def?.id || typeof def.run !== 'function') return;
        actions.push(def);
        window.dispatchEvent(new CustomEvent('mindly-plugin-action', { detail: def }));
    },
    listActions() {
        return [...actions];
    },
    on(hook, fn) {
        if (!hooks[hook]) hooks[hook] = [];
        hooks[hook].push(fn);
        return () => {
            hooks[hook] = hooks[hook].filter((x) => x !== fn);
        };
    },
    emit(hook, payload) {
        (hooks[hook] || []).forEach((fn) => {
            try {
                fn(payload);
            } catch (e) {
                console.warn('Plugin', hook, e);
            }
        });
    }
};

window.MindlySDK = MindlySDK;

MindlySDK.registerAction({
    id: 'exemplo.contador',
    label: 'Contar nós',
    async run({ getNodes }) {
        if (window.MindlyDialog) {
            await window.MindlyDialog.alert(`${getNodes().length} tópicos neste mapa.`, 'Contador de Nós');
        } else {
            console.log(`[Mindly Plugin] ${getNodes().length} tópicos neste mapa.`);
        }
    }
});
