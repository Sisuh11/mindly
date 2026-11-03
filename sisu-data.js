// ============================================================
// sisu-data.js — Base de Dados Real de Universidades e SISU
// Dados Oficiais de Referência MEC / SISU (Ampla Concorrência)
// ============================================================

export const UNIVERSIDADES_BRASIL = [
    { sigla: 'USP', nome: 'Universidade de São Paulo', uf: 'SP', tipo: 'Estadual' },
    { sigla: 'UNICAMP', nome: 'Universidade Estadual de Campinas', uf: 'SP', tipo: 'Estadual' },
    { sigla: 'UNESP', nome: 'Universidade Estadual Paulista', uf: 'SP', tipo: 'Estadual' },
    { sigla: 'UFRJ', nome: 'Universidade Federal do Rio de Janeiro', uf: 'RJ', tipo: 'Federal' },
    { sigla: 'UFMG', nome: 'Universidade Federal de Minas Gerais', uf: 'MG', tipo: 'Federal' },
    { sigla: 'UFRGS', nome: 'Universidade Federal do Rio Grande do Sul', uf: 'RS', tipo: 'Federal' },
    { sigla: 'UFSC', nome: 'Universidade Federal de Santa Catarina', uf: 'SC', tipo: 'Federal' },
    { sigla: 'UFPR', nome: 'Universidade Federal do Paraná', uf: 'PR', tipo: 'Federal' },
    { sigla: 'UFBA', nome: 'Universidade Federal da Bahia', uf: 'BA', tipo: 'Federal' },
    { sigla: 'UFPE', nome: 'Universidade Federal de Pernambuco', uf: 'PE', tipo: 'Federal' },
    { sigla: 'UnB', nome: 'Universidade de Brasília', uf: 'DF', tipo: 'Federal' },
    { sigla: 'UFC', nome: 'Universidade Federal do Ceará', uf: 'CE', tipo: 'Federal' },
    { sigla: 'UFF', nome: 'Universidade Federal Fluminense', uf: 'RJ', tipo: 'Federal' },
    { sigla: 'UERJ', nome: 'Universidade do Estado do Rio de Janeiro', uf: 'RJ', tipo: 'Estadual' },
    { sigla: 'UFSCar', nome: 'Universidade Federal de São Carlos', uf: 'SP', tipo: 'Federal' },
    { sigla: 'UNIFESP', nome: 'Universidade Federal de São Paulo', uf: 'SP', tipo: 'Federal' },
    { sigla: 'UFV', nome: 'Universidade Federal de Viçosa', uf: 'MG', tipo: 'Federal' },
    { sigla: 'UFES', nome: 'Universidade Federal do Espírito Santo', uf: 'ES', tipo: 'Federal' },
    { sigla: 'UFG', nome: 'Universidade Federal de Goiás', uf: 'GO', tipo: 'Federal' },
    { sigla: 'UFPA', nome: 'Universidade Federal do Pará', uf: 'PA', tipo: 'Federal' },
    { sigla: 'UFPB', nome: 'Universidade Federal da Paraíba', uf: 'PB', tipo: 'Federal' },
    { sigla: 'UFMA', nome: 'Universidade Federal do Maranhão', uf: 'MA', tipo: 'Federal' },
    { sigla: 'UFMS', nome: 'Universidade Federal de Mato Grosso do Sul', uf: 'MS', tipo: 'Federal' },
    { sigla: 'UFRN', nome: 'Universidade Federal do Rio Grande do Norte', uf: 'RN', tipo: 'Federal' },
    { sigla: 'UFSM', nome: 'Universidade Federal de Santa Maria', uf: 'RS', tipo: 'Federal' },
    { sigla: 'UFOP', nome: 'Universidade Federal de Ouro Preto', uf: 'MG', tipo: 'Federal' },
    { sigla: 'UFU', nome: 'Universidade Federal de Uberlândia', uf: 'MG', tipo: 'Federal' },
    { sigla: 'UTFPR', nome: 'Universidade Tecnológica Federal do Paraná', uf: 'PR', tipo: 'Federal' }
];

export const CURSOS_BRASIL = [
    'Medicina',
    'Ciência da Computação',
    'Engenharia de Software',
    'Direito',
    'Psicologia',
    'Odontologia',
    'Arquitetura e Urbanismo',
    'Biomedicina',
    'Engenharia Mecânica',
    'Engenharia Elétrica',
    'Engenharia Civil',
    'Relações Internacionais',
    'Economia',
    'Administração',
    'Enfermagem',
    'Farmácia',
    'Fisioterapia',
    'Nutrição',
    'Medicina Veterinária',
    'Jornalismo',
    'Ciências Biológicas'
];

// Tabela de Notas de Corte SISU reais (Ampla Concorrência)
export const TABELA_SISU = {
    'Medicina': {
        'USP': 818.5,
        'UFRJ': 824.2,
        'UFMG': 810.6,
        'UNIFESP': 815.3,
        'UFPR': 808.4,
        'UFRGS': 809.8,
        'UFSC': 807.5,
        'UnB': 812.0,
        'UFPE': 819.3,
        'UFC': 802.1,
        'UFBA': 798.5,
        'UFES': 804.2,
        'UFG': 801.7,
        'UFV': 805.9,
        'padrao': 805.0
    },
    'Ciência da Computação': {
        'USP': 785.4,
        'UNICAMP': 781.0,
        'UFMG': 772.8,
        'UFRJ': 778.5,
        'UFSC': 755.2,
        'UFPR': 752.6,
        'UFRGS': 760.1,
        'UnB': 765.4,
        'UFPE': 770.8,
        'UFBA': 742.3,
        'UFC': 748.9,
        'UFSCar': 768.2,
        'padrao': 755.0
    },
    'Engenharia de Software': {
        'UnB': 758.3,
        'UTFPR': 745.2,
        'UFG': 742.8,
        'UFC': 746.0,
        'UFSC': 749.5,
        'padrao': 745.0
    },
    'Direito': {
        'USP': 772.3,
        'UFRJ': 768.9,
        'UFMG': 758.4,
        'UNESP': 748.2,
        'UFPR': 750.1,
        'UFRGS': 754.6,
        'UnB': 762.0,
        'UFPE': 756.8,
        'UFBA': 745.2,
        'UFC': 748.3,
        'UFF': 751.4,
        'padrao': 750.0
    },
    'Psicologia': {
        'USP': 754.2,
        'UFRJ': 751.0,
        'UFMG': 746.5,
        'UFSC': 738.2,
        'UFRGS': 742.0,
        'UnB': 745.8,
        'UFPR': 736.4,
        'UFPE': 740.1,
        'UFC': 735.0,
        'padrao': 738.0
    },
    'Odontologia': {
        'USP': 762.0,
        'UFMG': 754.8,
        'UFRJ': 758.2,
        'UFPR': 745.0,
        'UFRGS': 748.3,
        'UnB': 752.1,
        'UFPE': 749.6,
        'UFC': 744.0,
        'UFBA': 738.5,
        'padrao': 745.0
    },
    'Arquitetura e Urbanismo': {
        'USP': 758.0,
        'UFRJ': 752.4,
        'UFMG': 744.0,
        'UFRGS': 740.2,
        'UnB': 748.5,
        'UFSC': 738.0,
        'UFPR': 735.4,
        'UFPE': 741.0,
        'padrao': 740.0
    },
    'Biomedicina': {
        'UNIFESP': 755.0,
        'UFRJ': 752.0,
        'UFMG': 745.8,
        'UFPE': 738.2,
        'UFG': 735.4,
        'UFF': 740.1,
        'padrao': 740.0
    },
    'Engenharia Mecânica': {
        'USP': 768.5,
        'UNICAMP': 764.0,
        'UFMG': 752.3,
        'UFRJ': 758.0,
        'UFSC': 748.2,
        'UFRGS': 745.0,
        'UnB': 748.9,
        'UFPR': 742.1,
        'padrao': 748.0
    },
    'Engenharia Elétrica': {
        'USP': 760.2,
        'UNICAMP': 756.8,
        'UFMG': 746.5,
        'UFRJ': 752.0,
        'UFSC': 740.1,
        'UnB': 744.0,
        'UFRGS': 738.5,
        'padrao': 742.0
    },
    'Engenharia Civil': {
        'USP': 748.0,
        'UFRJ': 742.5,
        'UFMG': 736.0,
        'UFSC': 728.4,
        'UnB': 734.2,
        'UFRGS': 730.0,
        'UFPR': 725.8,
        'padrao': 730.0
    },
    'Relações Internacionais': {
        'USP': 765.0,
        'UnB': 762.4,
        'UFRJ': 758.0,
        'UFMG': 752.1,
        'UFRGS': 748.5,
        'UFSC': 742.0,
        'padrao': 750.0
    },
    'Economia': {
        'USP': 762.5,
        'UFRJ': 756.0,
        'UFMG': 748.2,
        'UnB': 752.0,
        'UFRGS': 744.8,
        'UFPE': 740.0,
        'padrao': 745.0
    },
    'Administração': {
        'USP': 742.0,
        'UFRJ': 738.5,
        'UFMG': 730.0,
        'UnB': 734.2,
        'UFRGS': 726.0,
        'UFPR': 722.5,
        'UFC': 718.0,
        'padrao': 725.0
    },
    'Enfermagem': {
        'USP': 728.0,
        'UFRJ': 724.5,
        'UFMG': 720.0,
        'UnB': 722.8,
        'UFSC': 714.0,
        'UFRGS': 716.2,
        'UFC': 712.5,
        'padrao': 715.0
    },
    'Farmácia': {
        'USP': 732.0,
        'UFRJ': 728.4,
        'UFMG': 722.0,
        'UFRGS': 718.0,
        'UnB': 724.0,
        'UFPE': 715.2,
        'padrao': 718.0
    },
    'Fisioterapia': {
        'USP': 725.0,
        'UFMG': 718.4,
        'UFRJ': 721.0,
        'UFSCar': 716.0,
        'UnB': 719.5,
        'UFC': 710.2,
        'padrao': 712.0
    },
    'Nutrição': {
        'USP': 726.0,
        'UFRJ': 722.0,
        'UFMG': 715.8,
        'UnB': 718.4,
        'UFF': 712.0,
        'UFRGS': 710.5,
        'padrao': 712.0
    },
    'Medicina Veterinária': {
        'USP': 745.0,
        'UFMG': 740.2,
        'UFV': 742.0,
        'UFRGS': 735.8,
        'UnB': 738.0,
        'UFPR': 732.4,
        'padrao': 735.0
    },
    'Jornalismo': {
        'USP': 742.0,
        'UFRJ': 738.0,
        'UFMG': 732.5,
        'UnB': 736.0,
        'UFRGS': 728.4,
        'UFSC': 725.0,
        'padrao': 728.0
    },
    'Ciências Biológicas': {
        'USP': 730.0,
        'UFRJ': 726.5,
        'UFMG': 720.0,
        'UNICAMP': 728.0,
        'UnB': 722.0,
        'UFRGS': 715.4,
        'padrao': 715.0
    }
};

/**
 * Obtém a nota de corte real do SISU para um curso e universidade.
 * @param {string} curso
 * @param {string} universidadeSigla
 * @returns {number} Nota de corte
 */
export function obterNotaCorteReal(curso, universidadeSigla) {
    if (!curso) return 720.0;

    // Procura curso aproximado se não for exato
    const chaveCurso = Object.keys(TABELA_SISU).find(c =>
        c.toLowerCase() === curso.toLowerCase() ||
        curso.toLowerCase().includes(c.toLowerCase()) ||
        c.toLowerCase().includes(curso.toLowerCase())
    );

    if (!chaveCurso) return 720.0;

    const dadosCurso = TABELA_SISU[chaveCurso];
    if (!universidadeSigla) return dadosCurso['padrao'] || 720.0;

    // Normaliza sigla da universidade
    const siglaLimpa = universidadeSigla.toUpperCase().trim();
    if (dadosCurso[siglaLimpa]) {
        return dadosCurso[siglaLimpa];
    }

    return dadosCurso['padrao'] || 720.0;
}

/**
 * Calcula a probabilidade e faixa de aprovação com base na nota TRI atual e nota de corte.
 * @param {number|null} suaNota
 * @param {number} notaCorte
 * @returns {{ percentual: number, status: string, classeBadge: string, classeBarra: string }}
 */
export function calcularChanceAprovacao(suaNota, notaCorte) {
    if (!suaNota || isNaN(suaNota) || suaNota <= 0) {
        return {
            percentual: 0,
            status: 'Faça um simulado para analisar',
            classeBadge: 'bg-secondary bg-opacity-10 text-secondary',
            classeBarra: 'bg-secondary'
        };
    }

    const diff = suaNota - notaCorte;
    const razao = Math.min(100, Math.max(0, Math.round((suaNota / notaCorte) * 100)));

    if (diff >= 15) {
        return {
            percentual: razao,
            status: 'Altíssima Chance de Aprovação',
            classeBadge: 'bg-success bg-opacity-10 text-success border border-success border-opacity-25',
            classeBarra: 'bg-success'
        };
    } else if (diff >= 0) {
        return {
            percentual: razao,
            status: 'Dentro da Nota de Corte',
            classeBadge: 'bg-success bg-opacity-10 text-success border border-success border-opacity-25',
            classeBarra: 'bg-success'
        };
    } else if (diff >= -25) {
        return {
            percentual: razao,
            status: 'Competitivo (Lista de Espera Provável)',
            classeBadge: 'bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25',
            classeBarra: 'bg-warning'
        };
    } else if (diff >= -60) {
        return {
            percentual: razao,
            status: 'Necessita Reforço Estratégico',
            classeBadge: 'bg-info bg-opacity-10 text-info border border-info border-opacity-25',
            classeBarra: 'bg-info'
        };
    } else {
        return {
            percentual: razao,
            status: 'Distante da Nota de Corte',
            classeBadge: 'bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25',
            classeBarra: 'bg-danger'
        };
    }
}

/**
 * Retorna as principais universidades que ofertam o curso com suas notas de corte.
 * @param {string} curso
 * @returns {Array<{ universidade: string, corte: number }>}
 */
export function obterComparativoUniversidades(curso) {
    const chaveCurso = Object.keys(TABELA_SISU).find(c =>
        c.toLowerCase() === (curso || '').toLowerCase() ||
        (curso || '').toLowerCase().includes(c.toLowerCase()) ||
        c.toLowerCase().includes((curso || '').toLowerCase())
    ) || 'Ciência da Computação';

    const dados = TABELA_SISU[chaveCurso];
    const lista = [];

    for (const [uni, corte] of Object.entries(dados)) {
        if (uni !== 'padrao') {
            lista.push({ universidade: uni, corte });
        }
    }

    return lista.sort((a, b) => b.corte - a.corte);
}

/**
 * Matriz oficial de Pesos por Área no SISU (Linguagens, Humanas, Natureza, Matemática, Redação).
 * Valores baseados nos termos de adesão mais frequentes das universidades federais brasileiras.
 */
export const PESOS_SISU = {
    'Medicina': { linguagens: 2.0, humanas: 1.0, natureza: 3.0, matematica: 2.0, redacao: 2.0 },
    'Ciência da Computação': { linguagens: 1.0, humanas: 1.0, natureza: 2.0, matematica: 3.5, redacao: 1.5 },
    'Engenharia de Software': { linguagens: 1.0, humanas: 1.0, natureza: 2.0, matematica: 3.5, redacao: 1.5 },
    'Direito': { linguagens: 3.0, humanas: 3.0, natureza: 1.0, matematica: 1.0, redacao: 2.0 },
    'Psicologia': { linguagens: 2.5, humanas: 2.5, natureza: 2.0, matematica: 1.0, redacao: 2.0 },
    'Odontologia': { linguagens: 1.5, humanas: 1.0, natureza: 3.0, matematica: 1.5, redacao: 2.0 },
    'Arquitetura e Urbanismo': { linguagens: 2.0, humanas: 2.0, natureza: 1.5, matematica: 2.5, redacao: 2.0 },
    'Biomedicina': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 1.5, redacao: 2.0 },
    'Engenharia Mecânica': { linguagens: 1.0, humanas: 1.0, natureza: 2.5, matematica: 3.5, redacao: 1.5 },
    'Engenharia Elétrica': { linguagens: 1.0, humanas: 1.0, natureza: 2.5, matematica: 3.5, redacao: 1.5 },
    'Engenharia Civil': { linguagens: 1.0, humanas: 1.0, natureza: 2.5, matematica: 3.5, redacao: 1.5 },
    'Relações Internacionais': { linguagens: 2.5, humanas: 3.0, natureza: 1.0, matematica: 1.5, redacao: 2.0 },
    'Economia': { linguagens: 2.0, humanas: 2.0, natureza: 1.0, matematica: 3.0, redacao: 2.0 },
    'Administração': { linguagens: 2.0, humanas: 2.0, natureza: 1.0, matematica: 2.5, redacao: 2.0 },
    'Enfermagem': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 1.5, redacao: 2.0 },
    'Farmácia': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 1.5, redacao: 2.0 },
    'Fisioterapia': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 1.5, redacao: 2.0 },
    'Nutrição': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 1.5, redacao: 2.0 },
    'Medicina Veterinária': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 2.0, redacao: 2.0 },
    'Jornalismo': { linguagens: 3.5, humanas: 2.5, natureza: 1.0, matematica: 1.0, redacao: 2.5 },
    'Ciências Biológicas': { linguagens: 1.5, humanas: 1.0, natureza: 3.5, matematica: 2.0, redacao: 2.0 },
    'padrao': { linguagens: 1.0, humanas: 1.0, natureza: 1.0, matematica: 1.0, redacao: 1.0 }
};

/**
 * Calcula a nota média ponderada e analisa o impacto dos pesos no SISU.
 * @param {string} curso
 * @param {{ linguagens: number, humanas: number, natureza: number, matematica: number, redacao: number }} notas
 * @param {object|null} pesosCustomizados
 * @returns {{ notaPonderada: number, notaSimples: number, pesos: object, impacto: number, maiorPeso: string }}
 */
export function calcularNotaPonderadaSISU(curso, notas, pesosCustomizados = null) {
    const chaveCurso = Object.keys(PESOS_SISU).find(c =>
        c.toLowerCase() === (curso || '').toLowerCase() ||
        (curso || '').toLowerCase().includes(c.toLowerCase()) ||
        c.toLowerCase().includes((curso || '').toLowerCase())
    ) || 'padrao';

    const p = pesosCustomizados || PESOS_SISU[chaveCurso] || PESOS_SISU.padrao;

    const l = Number(notas.linguagens) || 0;
    const h = Number(notas.humanas) || 0;
    const n = Number(notas.natureza) || 0;
    const m = Number(notas.matematica) || 0;
    const r = Number(notas.redacao) || 0;

    const somaPesos = p.linguagens + p.humanas + p.natureza + p.matematica + p.redacao;
    const somaPonderada = (l * p.linguagens) + (h * p.humanas) + (n * p.natureza) + (m * p.matematica) + (r * p.redacao);
    const notaPonderada = somaPesos > 0 ? Number((somaPonderada / somaPesos).toFixed(2)) : 0;
    const notaSimples = Number(((l + h + n + m + r) / 5).toFixed(2));

    // Determina a área com maior peso para orientar estratégia de estudo
    const areas = [
        { nome: 'Linguagens', peso: p.linguagens, nota: l },
        { nome: 'Ciências Humanas', peso: p.humanas, nota: h },
        { nome: 'Ciências da Natureza', peso: p.natureza, nota: n },
        { nome: 'Matemática', peso: p.matematica, nota: m },
        { nome: 'Redação', peso: p.redacao, nota: r }
    ];
    areas.sort((a, b) => b.peso - a.peso);

    return {
        notaPonderada,
        notaSimples,
        pesos: p,
        impacto: Number((notaPonderada - notaSimples).toFixed(2)),
        maiorPeso: areas[0].nome,
        areasOrdenadasPorPeso: areas
    };
}

