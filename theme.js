// ============================================================
// theme.js — Gerenciamento Global de Tema & Navbar Dinâmica
// Integrado com Firebase Auth (import dinâmico) para dados reais
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    // -----------------------------------------------
    // 1. Gerenciamento de Navbar Dinâmica (Logado vs Visitante)
    // -----------------------------------------------
    const authContainer = document.querySelector('.auth-links');
    const navContainer = document.querySelector('.navbar-nav');
    const logoLink = document.querySelector('.navbar-brand');
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    const paginasPrivadas = [
        'dashboard.html', 'simulados.html', 'redacao-ia.html',
        'cronograma.html', 'chat.html', 'perfil.html', 'pomodoro.html',
        'mapas.html', 'mapa.html', 'flashcards.html', 'materias.html', 'workspaces.html',
        'gamificacao.html',
        'jogos.html'
    ];
    const isPrivateArea = paginasPrivadas.includes(currentPage);

    const escapeHtml = (value) => String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');

    const isActive = (path) => {
        if (currentPage === path) return 'active';
        if (path === 'materias.html' && currentPage.startsWith('materia-')) return 'active';
        if (path === 'mapas.html' && currentPage === 'mapa.html') return 'active';
        return '';
    };

    // Garante que o body esteja sempre visível
    if (document.body) {
        document.body.style.visibility = 'visible';
        document.body.style.opacity = '1';
    }

    if (navContainer && isPrivateArea) {
        navContainer.innerHTML = `
            <li class="nav-item"><a class="nav-link ${isActive('dashboard.html')}" href="dashboard.html">Visão Geral</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('materias.html')}" href="materias.html">Disciplinas</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('simulados.html')}" href="simulados.html">Simulados</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('mapas.html')}" href="mapas.html">Mapas</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('workspaces.html')}" href="workspaces.html">Workspaces</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('redacao-ia.html')}" href="redacao-ia.html">Redação IA</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('chat.html')}" href="chat.html">Mindly AI</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('gamificacao.html')}" href="gamificacao.html">Gamificação</a></li>
            <li class="nav-item"><a class="nav-link ${isActive('jogos.html')}" href="jogos.html">Jogos</a></li>
        `;
    }

    if (authContainer) {
        if (isPrivateArea) {
            if (logoLink) logoLink.href = 'dashboard.html';

            // Renderiza navbar com placeholder — será atualizado pelo Firebase Auth
            authContainer.innerHTML = `
                <a href="perfil.html" class="d-flex align-items-center text-decoration-none me-2 pe-3 border-end" style="color: inherit;">
                    <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=loading" alt="Avatar" class="rounded-circle border me-2" width="34" height="34" id="navAvatar" style="opacity:0.4;transition:opacity 0.3s ease">
                    <span class="fw-semibold small d-none d-lg-inline" style="color: var(--text-main);" id="navUserName">Carregando...</span>
                </a>
                <a href="#" id="btnLogoutGlobal" class="text-muted small text-decoration-none me-2" title="Sair da Conta">
                    <i class="bi bi-box-arrow-right fs-5"></i>
                </a>
            `;

            const btnLogout = document.getElementById('btnLogoutGlobal');
            if (btnLogout) {
                btnLogout.addEventListener('click', async (e) => {
                    e.preventDefault();
                    try {
                        const { fazerLogout } = await import('./auth.js');
                        await fazerLogout();
                    } catch {
                        localStorage.removeItem('mindly_user_profile');
                        localStorage.removeItem('mindly_user_logged');
                        window.location.replace('login.html');
                    }
                });
            }

            // Carrega dados do perfil e navbar via Firebase Auth
            import('./firebase-config.js').then(({ auth }) => {
                import('https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js').then(({ onAuthStateChanged: onAuth }) => {
                    const unsubscribe = onAuth(auth, (user) => {
                        unsubscribe();
                        const navUserName = document.getElementById('navUserName');
                        const navAvatar = document.getElementById('navAvatar');

                        const perfilLocal = (() => {
                            try { return JSON.parse(localStorage.getItem('mindly_user_profile') || '{}'); } catch { return {}; }
                        })();

                        const nome = user?.displayName || perfilLocal.nome || user?.email?.split('@')[0] || 'Estudante';
                        if (navUserName) navUserName.textContent = nome;

                        let avatarSrc = perfilLocal.fotoPerfil || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(nome)}`;
                        if (user?.photoURL) {
                            try {
                                const url = new URL(user.photoURL);
                                if (url.protocol === 'https:' || url.protocol === 'http:') avatarSrc = url.href;
                            } catch { /* usa padrão */ }
                        }
                        if (navAvatar) {
                            navAvatar.src = avatarSrc;
                            navAvatar.style.opacity = '1';
                        }

                        // Revela a página suavemente
                        if (document.body) {
                            document.body.style.opacity = '1';
                        }
                    });
                }).catch(() => {
                    if (document.body) document.body.style.opacity = '1';
                });
            }).catch(() => {
                if (document.body) document.body.style.opacity = '1';
            });

        } else {
            if (logoLink) logoLink.href = 'index.html';

            authContainer.innerHTML = `
                <a href="login.html" class="btn btn-outline-custom">Entrar</a>
                <a href="cadastro.html" class="btn btn-solid">Criar Conta</a>
            `;

            // Limpa flag de redirecionamento para evitar loop entre login/dashboard
    if (window.__mindlyRedirecting) window.__mindlyRedirecting = false;
            if (document.body) {
                document.body.style.opacity = '1';
            }
        }

        let btnTemaInjetado = document.createElement('button');
        btnTemaInjetado.id = 'theme-toggle';
        btnTemaInjetado.title = 'Alternar Tema Claro/Escuro';
        btnTemaInjetado.innerHTML = '<i class="bi bi-moon-stars"></i>';
        authContainer.appendChild(btnTemaInjetado);
    } else {
        // Sem authContainer — revela a página
        if (document.body) document.body.style.opacity = '1';
    }

    // -----------------------------------------------
    // 2. Lógica de Tema (Light -> Dark -> OLED Black)
    // -----------------------------------------------
    const btnAlternarTema = document.getElementById('theme-toggle');
    const preferenciaSistema = window.matchMedia('(prefers-color-scheme: dark)');

    const aplicarTema = (tema) => {
        if (tema === 'oled') {
            document.documentElement.setAttribute('data-theme', 'oled');
            if (btnAlternarTema) {
                btnAlternarTema.innerHTML = '<i class="bi bi-circle-fill text-dark" style="filter: drop-shadow(0 0 2px rgba(255,255,255,0.8)); font-size: 0.85rem;"></i>';
                btnAlternarTema.title = 'Tema Atual: OLED Black (Clique para Claro)';
            }
        } else if (tema === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            if (btnAlternarTema) {
                btnAlternarTema.innerHTML = '<i class="bi bi-moon-stars-fill"></i>';
                btnAlternarTema.title = 'Tema Atual: Modo Escuro (Clique para OLED Black)';
            }
        } else {
            document.documentElement.removeAttribute('data-theme');
            if (btnAlternarTema) {
                btnAlternarTema.innerHTML = '<i class="bi bi-sun-fill"></i>';
                btnAlternarTema.title = 'Tema Atual: Modo Claro (Clique para Modo Escuro)';
            }
        }
        window.dispatchEvent(new CustomEvent('mindlyThemeChanged', { detail: tema }));
    };

    const temaSalvo = localStorage.getItem('theme');
    const temaInicial = temaSalvo || (preferenciaSistema.matches ? 'dark' : 'light');
    aplicarTema(temaInicial);

    if (btnAlternarTema) {
        btnAlternarTema.addEventListener('click', (e) => {
            e.preventDefault();
            const temaAtual = document.documentElement.getAttribute('data-theme') || 'light';
            let novoTema = 'dark';
            if (temaAtual === 'light') novoTema = 'dark';
            else if (temaAtual === 'dark') novoTema = 'oled';
            else novoTema = 'light';

            const trocar = () => {
                localStorage.setItem('theme', novoTema);
                aplicarTema(novoTema);
            };

            // Se o navegador suportar View Transitions e o usuário não preferir movimento reduzido
            if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const x = e.clientX || window.innerWidth / 2;
                const y = e.clientY || window.innerHeight / 2;
                const endRadius = Math.hypot(
                    Math.max(x, window.innerWidth - x),
                    Math.max(y, window.innerHeight - y)
                );

                const transition = document.startViewTransition(() => {
                    trocar();
                });

                transition.ready.then(() => {
                    document.documentElement.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${endRadius}px at ${x}px ${y}px)`
                            ]
                        },
                        {
                            duration: 480,
                            easing: 'cubic-bezier(0.2, 0, 0, 1)',
                            pseudoElement: '::view-transition-new(root)'
                        }
                    );
                });
            } else {
                trocar();
            }
        });
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js', { scope: '/' }).catch(() => {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        });
    }

    // Carregamento resiliente do Antigravity Engine v2.5 & Storage Adapter
    if (!window.StorageAdapter) {
        const saScript = document.createElement('script');
        saScript.src = './js/storage-adapter.js';
        saScript.defer = true;
        document.head.appendChild(saScript);
    }

    if (!window.__antigravityEngineInitialized) {
        const agScript = document.createElement('script');
        agScript.src = './antigravity-engine.js';
        agScript.defer = true;
        document.head.appendChild(agScript);
    }

    // Selection Toolbar contextual — carrega em todas as páginas privadas
    if (isPrivateArea && !window.__selectionToolbarInit) {
        const stScript = document.createElement('script');
        stScript.src = './js/utils/selection-toolbar.js';
        stScript.defer = true;
        document.head.appendChild(stScript);
    }

    // PWA Manifest — injeta link se não existir
    if (!document.querySelector('link[rel="manifest"]')) {
        const manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        manifestLink.href = './manifest.json';
        document.head.appendChild(manifestLink);
    }

    // PWA Notifications & App Badge API — carrega em páginas privadas
    if (isPrivateArea && !window.__mindlyPWAInit) {
        const pwaScript = document.createElement('script');
        pwaScript.src = './js/utils/pwa-notifications.js';
        pwaScript.defer = true;
        document.head.appendChild(pwaScript);
    }

    // Learning Analytics — carrega no dashboard
    if (currentPage === 'dashboard.html') {
        const laScript = document.createElement('script');
        laScript.src = './js/analytics/learning-reports.js';
        laScript.defer = true;
        document.head.appendChild(laScript);
    }

    // -------------------------------------------------------
    // LGPD: Banner de Consentimento de Cookies & Privacidade
    // -------------------------------------------------------
    (function initLGPDCookieConsent() {
        const CONSENT_KEY = 'mindly_cookie_consent';
        const consent = localStorage.getItem(CONSENT_KEY);
        if (consent) return; // Consentimento já registrado

        const banner = document.createElement('div');
        banner.id = 'mindly-lgpd-banner';
        banner.setAttribute('role', 'region');
        banner.setAttribute('aria-label', 'Consentimento de Cookies e Privacidade LGPD');
        banner.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 20px;
            right: 20px;
            max-width: 580px;
            margin: 0 auto;
            background: var(--bg-card, #FFFFFF);
            border: 1px solid var(--border-color, #E2E8F0);
            border-radius: 16px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
            padding: 1.25rem;
            z-index: 99999;
            font-family: 'Inter', system-ui, sans-serif;
            color: var(--text-main, #0F172A);
            backdrop-filter: blur(12px);
            animation: slideUpLGPD 0.35s ease;
        `;

        banner.innerHTML = `
            <style>
                @keyframes slideUpLGPD {
                    from { transform: translateY(100%); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
            </style>
            <div class="d-flex align-items-start gap-3">
                <div style="font-size: 1.5rem; color: #EF4423; flex-shrink: 0; margin-top: 2px;">
                    <i class="bi bi-shield-check"></i>
                </div>
                <div style="flex: 1;">
                    <h6 class="fw-bold mb-1" style="font-size: 0.95rem; color: var(--text-main, #0F172A);">Sua Privacidade e Dados (LGPD)</h6>
                    <p class="small text-muted mb-3" style="font-size: 0.82rem; line-height: 1.45;">
                        Utilizamos cookies e armazenamento local para autenticação segura, preferências de tema e aferição pedagógica de simulados. Respeitamos a sua privacidade e não vendemos seus dados. Conheça nossos <a href="Termos de Serviço.html#privacidade" style="color: #EF4423; text-decoration: underline;">Termos & Diretrizes LGPD</a>.
                    </p>
                    <div class="d-flex gap-2 flex-wrap justify-content-end">
                        <button id="btnLgpdNecessarios" class="btn btn-sm btn-outline-secondary rounded-pill px-3" style="font-size: 0.78rem;">
                            Apenas Necessários
                        </button>
                        <button id="btnLgpdAceitar" class="btn btn-sm btn-solid rounded-pill px-3" style="font-size: 0.78rem; background: #EF4423; color: #fff; border: none;">
                            Aceitar Todos
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(banner);

        const fecharBanner = (tipo) => {
            localStorage.setItem(CONSENT_KEY, JSON.stringify({
                status: tipo,
                timestamp: new Date().toISOString(),
                versao: '1.0-lgpd'
            }));
            banner.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
            banner.style.opacity = '0';
            banner.style.transform = 'translateY(20px)';
            setTimeout(() => banner.remove(), 260);
        };

        document.getElementById('btnLgpdAceitar')?.addEventListener('click', () => fecharBanner('todos'));
        document.getElementById('btnLgpdNecessarios')?.addEventListener('click', () => fecharBanner('necessarios'));
    })();

    // Carregamento dinâmico da Busca Global Unificada (Ctrl+K / Cmd+K)
    if (!window.GlobalSearch) {
        const scriptSearch = document.createElement('script');
        scriptSearch.src = 'js/navigation/global-search.js';
        scriptSearch.async = true;
        document.head.appendChild(scriptSearch);
    }
});


