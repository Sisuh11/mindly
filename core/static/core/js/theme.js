document.addEventListener('DOMContentLoaded', () => {
    // -----------------------------------------------
    // 1. Gerenciamento de Tema (Persistência e Alternância)
    // -----------------------------------------------
    const authContainer = document.querySelector('.auth-links');
    
    // Injeção do botão de tema se houver um container auth
    if (authContainer) {
        let btnAlternarTema = document.createElement('button');
        btnAlternarTema.id = 'theme-toggle';
        btnAlternarTema.className = 'btn btn-link ms-lg-3 p-0';
        btnAlternarTema.style.color = 'var(--text-main)';
        btnAlternarTema.style.fontSize = '1.2rem';
        btnAlternarTema.innerHTML = '<i class="bi bi-moon-stars-fill"></i>';
        authContainer.appendChild(btnAlternarTema);
    }

    const btnAlternarTema = document.getElementById('theme-toggle');
    const preferenciaSistema = window.matchMedia('(prefers-color-scheme: dark)');

    const aplicarTema = (tema) => {
        if (tema === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            if (btnAlternarTema) btnAlternarTema.innerHTML = '<i class="bi bi-sun-fill"></i>';
        } else {
            document.documentElement.removeAttribute('data-theme');
            if (btnAlternarTema) btnAlternarTema.innerHTML = '<i class="bi bi-moon-stars-fill"></i>';
        }
    };

    const temaSalvo = localStorage.getItem('theme');
    const temaInicial = temaSalvo || (preferenciaSistema.matches ? 'dark' : 'light');
    aplicarTema(temaInicial);

    if (btnAlternarTema) {
        btnAlternarTema.addEventListener('click', (e) => {
            e.preventDefault();
            const novoTema = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme', novoTema);
            aplicarTema(novoTema);
        });
    }

    // -----------------------------------------------
    // 2. Função Global para Avatares
    // -----------------------------------------------
    window.setMindlyAvatar = (seed) => {
        localStorage.setItem('mindly_avatar', seed);
        const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
        
        // Atualiza Navbar
        const navAvatar = document.getElementById('navAvatar');
        if (navAvatar) navAvatar.src = avatarUrl;
        
        // Atualiza Perfil (se estiver na página de perfil)
        const profileAvatar = document.getElementById('userAvatarProfile');
        if (profileAvatar) profileAvatar.src = avatarUrl;
        
        // Atualiza Dashboard (se estiver na página de dashboard)
        const dashAvatar = document.getElementById('userAvatar');
        if (dashAvatar) dashAvatar.src = avatarUrl;

        // Dispara evento para outros componentes se necessário
        window.dispatchEvent(new CustomEvent('mindlyAvatarChanged', { detail: seed }));
    };
});
