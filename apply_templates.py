import os
import re

BASE_DIR = '/home/joao-victor/Downloads/mindly-backend'
TEMPLATES_DIR = os.path.join(BASE_DIR, 'core/templates/core')

# TAREFA 5 - cadastro.html
cadastro_path = os.path.join(TEMPLATES_DIR, 'cadastro.html')
with open(cadastro_path, 'r', encoding='utf-8') as f:
    content = f.read()
content = content.replace('var(--bg-card)', 'var(--bg-light)')
with open(cadastro_path, 'w', encoding='utf-8') as f:
    f.write(content)

# TAREFA 6 - dashboard.html e perfil.html, e templates com navbar
dashboard_path = os.path.join(TEMPLATES_DIR, 'dashboard.html')
with open(dashboard_path, 'r', encoding='utf-8') as f:
    dash = f.read()
dash = dash.replace('Olá, Alex! 👋', 'Olá, {{ request.user.first_name }}! 👋')
dash = dash.replace('>Alex</span>', '>{{ request.user.first_name }}</span>')
dash = re.sub(r'LVL \d+', 'LVL {{ request.user.perfilusuario.nivel }}', dash)
dash = re.sub(r'\d+ dias de foco', '{{ request.user.perfilusuario.dias_foco }} dias de foco', dash)
dash = re.sub(r'<span class="stat-value">\d+</span>\s*<span class="stat-label">Questões</span>', '<span class="stat-value">0</span>\n                    <span class="stat-label">Questões</span>', dash)
dash = re.sub(r'<span class="stat-value">\d+h</span>\s*<span class="stat-label">Estudo</span>', '<span class="stat-value">0h</span>\n                    <span class="stat-label">Estudo</span>', dash)
dash = re.sub(r'<span class="stat-value">\d+</span>\s*<span class="stat-label">Flashcards</span>', '<span class="stat-value">0</span>\n                    <span class="stat-label">Flashcards</span>', dash)
dash = re.sub(r'<span class="stat-value">\d+</span>\s*<span class="stat-label">Redação</span>', '<span class="stat-value">0</span>\n                    <span class="stat-label">Redação</span>', dash)
dash = re.sub(r'\d+ / 2800 XP', '{{ request.user.perfilusuario.xp_atual }} XP', dash)
with open(dashboard_path, 'w', encoding='utf-8') as f:
    f.write(dash)

perfil_path = os.path.join(TEMPLATES_DIR, 'perfil.html')
with open(perfil_path, 'r', encoding='utf-8') as f:
    perf = f.read()
perf = perf.replace('>Alex Mindly<', '>{{ request.user.first_name }} {{ request.user.last_name }}<')
perf = perf.replace('Membro desde Março de 2026', 'membro desde {{ request.user.date_joined|date:"d \de F \de Y" }}')
perf = perf.replace('>alex@estudante.com.br<', '>{{ request.user.email }}<')
perf = re.sub(r'LVL \d+', 'LVL {{ request.user.perfilusuario.nivel }}', perf)
perf = re.sub(r'\d+ XP', '{{ request.user.perfilusuario.xp_atual }} XP', perf)
with open(perfil_path, 'w', encoding='utf-8') as f:
    f.write(perf)

nav_templates = [
    'flashcards.html', 'simulados.html', 'materias.html', 'cronograma.html', 
    'pomodoro.html', 'redacao-ia.html', 'chat.html', 'checkout.html', 
    'materia-humanas.html', 'materia-linguagens.html', 'materia-matematica.html', 
    'materia-natureza.html', 'materia-redacao.html', 'planos.html', 'premium.html'
]
for t in nav_templates:
    path = os.path.join(TEMPLATES_DIR, t)
    if os.path.exists(path):
        with open(path, 'r', encoding='utf-8') as f:
            content = f.read()
        content = content.replace('>Alex</span>', '>{{ request.user.first_name }}</span>')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(content)

# TAREFA 8 - Logout button em todas as páginas protegidas
logout_form = """<form method="POST" action="{% url 'core:logout' %}" class="d-inline ms-2">
    {% csrf_token %}
    <button type="submit" class="btn btn-link p-0" style="color: var(--text-main);">
        <i class="bi bi-box-arrow-right fs-5"></i>
    </button>
</form>"""

# Add the logout_form in the auth-links of the specified templates
protected_templates = [
    'dashboard.html', 'materias.html', 'simulados.html', 'flashcards.html', 
    'pomodoro.html', 'cronograma.html', 'redacao-ia.html', 'chat.html', 
    'materia-humanas.html', 'materia-linguagens.html', 'materia-matematica.html', 
    'materia-natureza.html', 'materia-redacao.html'
]

for t in protected_templates:
    path = os.path.join(TEMPLATES_DIR, t)
    if os.path.exists(path):
        with open(path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # In the HTML, the user's name is inside a <span> inside an <a>. 
        # We want to append the logout_form right after the </a> that contains the avatar/name.
        # Find: >{{ request.user.first_name }}</span>\n                    </a>
        pattern = r'(>{{ request\.user\.first_name }}</span>\s*</a>)'
        
        if re.search(pattern, content):
            content = re.sub(pattern, r'\1\n                    ' + logout_form.replace('\n', '\n                    '), content)
        else:
            # Maybe it still has Alex Mindly or something?
            pattern2 = r'(>Alex</span>\s*</a>)'
            if re.search(pattern2, content):
                content = re.sub(pattern2, r'\1\n                    ' + logout_form.replace('\n', '\n                    '), content)
                
        with open(path, 'w', encoding='utf-8') as f:
            f.write(content)

print("Templates processados com sucesso.")
