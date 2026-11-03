// ============================================================
// mapas-ai.js — cliente da Gemini via função serverless
// com fallback direto à API Gemini (client-side)
// ============================================================

import { auth } from './firebase-config.js';

const ENDPOINTS = [
    '/api/gemini',
    'https://southamerica-east1-mindly-19bfe.cloudfunctions.net/geminiMapa',
    '/api/gemini-mapa/'
];

// Chave pública do cliente — usada apenas quando os endpoints serverless estão offline
const GEMINI_API_KEY = 'AIzaSyAKUwhOdn874HkVXcvhvlYesQ3y6xsdA1s';
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-flash-latest'];

function buildClientPrompt(action, payload = {}) {
    const topico = payload.topico || payload.texto || payload.mensagem || '';
    const mapaResumo = payload.mapaResumo || '';

    const schemaMapa = `Responda SOMENTE com JSON válido neste formato:
{"title":"string","root":{"label":"string","children":[{"label":"string","children":[]}]}}
Regras: português do Brasil, 2 a 4 níveis, 4 a 8 ramos no primeiro nível, labels curtas (máx. 48 caracteres).`;

    switch (action) {
        case 'brainstorm':
            return `${schemaMapa}\nGere um mapa mental de brainstorming sobre: ${topico}`;
        case 'textToMap':
            return `${schemaMapa}\nConverta o texto/notas abaixo em um mapa mental hierárquico:\n\n${topico}`;
        case 'imageToMap':
            return `${schemaMapa}\nAnalise a imagem e extraia um mapa mental fiel ao conteúdo visível.`;
        case 'explain':
            return `Explique de forma clara, em português do Brasil, o tópico "${topico}" no contexto deste mapa mental:\n${mapaResumo}\nUse 3 parágrafos curtos e 4 bullets de revisão para o ENEM, se aplicável.`;
        case 'chat': {
            const systemInstruction = payload.systemInstruction || 'Você é o Tutor Inteligente Mindly AI para o ENEM. Explique com didática impecável e foco pedagógico de alto nível.';
            return `${systemInstruction}\n\nContexto do mapa mental aberto (se houver):\n${mapaResumo || 'nenhum'}\n\nPergunta do estudante: ${topico}\nResponda objetiva e completamente em português do Brasil.`;
        }
        case 'essay':
            return payload.promptOverride || `Avalie a redação abaixo segundo as 5 competências oficiais do ENEM.\nResponda SOMENTE JSON válido neste formato: {"competencias":[{"nota":0,"justificativa":""},{"nota":0,"justificativa":""},{"nota":0,"justificativa":""},{"nota":0,"justificativa":""},{"nota":0,"justificativa":""}],"notaTotal":0,"parecer":""}.\nTema: ${topico}\nRedação:\n${payload.texto || ''}`;
        case 'flashcards':
            return `Com base neste mapa mental, gere flashcards de estudo.\n${mapaResumo}\nResponda SOMENTE JSON: {"cards":[{"frente":"...","verso":"..."}]}\nGere de 8 a 16 cards.`;
        case 'quiz':
            return `Com base neste mapa mental, gere um simulado curto.\n${mapaResumo}\nResponda SOMENTE JSON: {"questoes":[{"enunciado":"...","alternativas":["A","B","C","D"],"correta":0,"explicacao":"..."}]}\n5 a 8 questões de múltipla escolha.`;
        default:
            return topico;
    }
}

async function chamarGeminiDireto(action, payload = {}) {
    const prompt = buildClientPrompt(action, payload);
    let contents = [];

    if (action === 'chat' && Array.isArray(payload.history) && payload.history.length > 0) {
        const valid = payload.history.filter(h => h && (h.role === 'user' || h.role === 'model') && (h.parts || h.text));
        const recent = valid.slice(-10);
        for (const item of recent) {
            const parts = item.parts || [{ text: String(item.text || item.mensagem || '') }];
            contents.push({
                role: item.role,
                parts: parts.map(p => typeof p === 'string' ? { text: p } : p)
            });
        }
        contents.push({ role: 'user', parts: [{ text: prompt }] });
    } else {
        const parts = [{ text: prompt }];
        if (payload.image && payload.image.base64 && payload.image.mimeType) {
            parts.unshift({
                inline_data: {
                    mime_type: payload.image.mimeType,
                    data: payload.image.base64,
                },
            });
        }
        contents = [{ role: 'user', parts }];
    }

    let lastError = null;
    for (const model of GEMINI_MODELS) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents,
                    generationConfig: {
                        temperature: action === 'chat' ? 0.4 : 0.7,
                        maxOutputTokens: action === 'chat' ? 1024 : 4096,
                    },
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                lastError = data.error?.message || `HTTP ${res.status}`;
                if (res.status === 429 || res.status === 503) continue;
                throw new Error(lastError);
            }
            const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('\n') || '';

            let json = null;
            try {
                const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
                const raw = (fenced ? fenced[1] : text).trim();
                json = JSON.parse(raw);
            } catch { /* not JSON */ }

            return { texto: text, dados: json, action, fontes: [] };
        } catch (e) {
            if (e.message && (e.message.includes('429') || e.message.includes('503'))) {
                lastError = e.message;
                continue;
            }
            throw e;
        }
    }
    throw new Error(lastError || 'Falha ao conectar à Mindly AI');
}

async function chamarGeminiStreamDireto(action, payload = {}, onChunk = () => {}) {
    const prompt = buildClientPrompt(action, payload);
    let contents = [];

    if (action === 'chat' && Array.isArray(payload.history) && payload.history.length > 0) {
        const valid = payload.history.filter(h => h && (h.role === 'user' || h.role === 'model') && (h.parts || h.text));
        const recent = valid.slice(-10);
        for (const item of recent) {
            const parts = item.parts || [{ text: String(item.text || item.mensagem || '') }];
            contents.push({
                role: item.role,
                parts: parts.map(p => typeof p === 'string' ? { text: p } : p)
            });
        }
        contents.push({ role: 'user', parts: [{ text: prompt }] });
    } else {
        const parts = [{ text: prompt }];
        contents = [{ role: 'user', parts }];
    }

    let lastError = null;
    for (const model of GEMINI_MODELS) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(GEMINI_API_KEY)}`;
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents,
                    generationConfig: {
                        temperature: 0.4,
                        maxOutputTokens: 1024,
                    },
                }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                lastError = err.error?.message || `HTTP ${res.status}`;
                continue;
            }

            if (res.body && typeof res.body.getReader === 'function') {
                const reader = res.body.getReader();
                const decoder = new TextDecoder('utf-8');
                let acumulado = '';
                let buffer = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop(); // guarda linha incompleta

                    for (const line of lines) {
                        if (!line.startsWith('data: ')) continue;
                        const jsonStr = line.slice(6).trim();
                        if (!jsonStr || jsonStr === '[DONE]') continue;
                        try {
                            const obj = JSON.parse(jsonStr);
                            const chunk = obj.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
                            if (chunk) {
                                acumulado += chunk;
                                onChunk(chunk, acumulado);
                            }
                        } catch { /* ignora JSON malformado */ }
                    }
                }
                return { texto: acumulado, stream: true };
            }

            // Fallback não-stream
            const data = await res.json().catch(() => ({}));
            const texto = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
            onChunk(texto, texto);
            return { texto, stream: false };
        } catch (e) {
            lastError = e.message;
        }
    }
    throw new Error(lastError || 'Não foi possível conectar à Mindly AI.');
}

export async function chamarGemini(action, payload = {}) {
    const user = auth.currentUser;
    const token = user ? await user.getIdToken().catch(() => '') : '';

    let lastError = null;
    for (const url of ENDPOINTS) {
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify({ action, ...payload })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && (data.texto || data.resposta || data.title || data.root || data.dados)) return data;
            lastError = data.erro || `HTTP ${res.status}`;
            if (res.status === 404 || res.status === 405) {
                continue;
            }
        } catch (err) {
            lastError = err.message || lastError;
        }
    }

    // Fallback direto à API Gemini (client-side)
    try {
        return await chamarGeminiDireto(action, payload);
    } catch (err) {
        return { texto: 'A Mindly AI está temporariamente indisponível. Tente novamente em alguns instantes.', erro: err.message, fallback: true };
    }
}

export async function chamarGeminiStream(action, payload = {}, onChunk = () => {}) {
    const user = auth.currentUser;
    const token = user ? await user.getIdToken().catch(() => '') : '';

    for (const url of ENDPOINTS) {
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify({ action, stream: true, ...payload })
            });

            if (!res.ok) continue;

            if (res.body && typeof res.body.getReader === 'function') {
                const reader = res.body.getReader();
                const decoder = new TextDecoder('utf-8');
                let bufferCompleto = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const chunk = decoder.decode(value, { stream: true });
                    bufferCompleto += chunk;
                    onChunk(chunk, bufferCompleto);
                }
                return { texto: bufferCompleto, stream: true };
            } else {
                const data = await res.json();
                const texto = data.texto || data.resposta || '';
                onChunk(texto, texto);
                return { texto, stream: false };
            }
        } catch (_) {
            // Continua para o próximo endpoint
        }
    }

    // Fallback direto com streaming real via SSE
    try {
        return await chamarGeminiStreamDireto(action, payload, onChunk);
    } catch (err) {
        throw new Error(err.message || 'Falha ao conectar ao Mindly AI');
    }
}

export async function arquivoParaInline(file) {
    const mimeType = file.type || 'image/jpeg';
    const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || '');
            const comma = result.indexOf(',');
            resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
        reader.readAsDataURL(file);
    });
    return { mimeType, base64 };
}
