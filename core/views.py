"""
Views do app core.

Páginas públicas  — servidas como TemplateView simples.
Autenticação      — LoginView, CadastroView e LogoutView com lógica real.
Área logada       — todas protegidas com login_required para garantir
                    que somente sessões Django autenticadas acessem o conteúdo;
                    nunca dependemos de localStorage para isso.
"""

from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect, render
from django.utils.decorators import method_decorator
from django.views import View
from django.views.generic import TemplateView

from .forms import CadastroForm, LoginForm


# ---------------------------------------------------------------------------
# Páginas públicas
# ---------------------------------------------------------------------------

class IndexView(TemplateView):
    template_name = 'core/index.html'


class SobreView(TemplateView):
    template_name = 'core/sobre.html'


class SuporteView(TemplateView):
    template_name = 'core/suporte.html'


class FerramentasView(TemplateView):
    template_name = 'core/ferramentas.html'


class PlanosView(TemplateView):
    template_name = 'core/planos.html'


class PremiumView(TemplateView):
    template_name = 'core/premium.html'


class CheckoutView(TemplateView):
    template_name = 'core/checkout.html'


# ---------------------------------------------------------------------------
# Autenticação
# ---------------------------------------------------------------------------

class LoginView(View):
    """
    Autentica o usuário pelo e-mail e senha.

    GET  → exibe o formulário vazio.
    POST → valida credenciais; em caso de sucesso, inicia sessão Django
           e redireciona para a URL de destino (ou dashboard como padrão).
    """

    template_name = 'core/login.html'

    def get(self, request):
        # Usuário já logado não precisa ver a tela de login
        if request.user.is_authenticated:
            return redirect('core:dashboard')
        return render(request, self.template_name, {'form': LoginForm()})

    def post(self, request):
        form = LoginForm(request.POST)

        if form.is_valid():
            login(request, form.get_usuario())
            destino = request.GET.get('next', 'core:dashboard')
            return redirect(destino)

        return render(request, self.template_name, {'form': form})


class CadastroView(View):
    """
    Registra um novo usuário na plataforma.

    GET  → exibe o formulário vazio.
    POST → valida os dados, cria o usuário (senha com hash) e redireciona
           para o login — o usuário deve autenticar-se explicitamente.
    """

    template_name = 'core/cadastro.html'

    def get(self, request):
        if request.user.is_authenticated:
            return redirect('core:dashboard')
        return render(request, self.template_name, {'form': CadastroForm()})

    def post(self, request):
        form = CadastroForm(request.POST)

        if form.is_valid():
            novo_usuario = form.salvar()
            messages.success(
                request,
                f'Conta criada com sucesso! Bem-vindo(a), {novo_usuario.first_name}. '
                'Faça login para acessar a plataforma.'
            )
            return redirect('core:login')

        return render(request, self.template_name, {'form': form})


class LogoutView(View):
    """
    Encerra a sessão do usuário e redireciona para a página inicial.
    Aceita apenas POST para evitar logout acidental via GET (CSRF protection).
    """

    def post(self, request):
        logout(request)
        return redirect('core:index')


# ---------------------------------------------------------------------------
# Área logada — todas exigem autenticação Django no servidor
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class DashboardView(TemplateView):
    template_name = 'core/dashboard.html'


@method_decorator(login_required, name='dispatch')
class PerfilView(TemplateView):
    template_name = 'core/perfil.html'


@method_decorator(login_required, name='dispatch')
class ChatView(TemplateView):
    template_name = 'core/chat.html'


# ---------------------------------------------------------------------------
# Matérias — área logada
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class MateriasView(TemplateView):
    template_name = 'core/materias.html'


@method_decorator(login_required, name='dispatch')
class MateriaHumanasView(TemplateView):
    template_name = 'core/materia-humanas.html'


@method_decorator(login_required, name='dispatch')
class MateriaLinguagensView(TemplateView):
    template_name = 'core/materia-linguagens.html'


@method_decorator(login_required, name='dispatch')
class MateriaMatematicaView(TemplateView):
    template_name = 'core/materia-matematica.html'


@method_decorator(login_required, name='dispatch')
class MateriaNaturezaView(TemplateView):
    template_name = 'core/materia-natureza.html'


@method_decorator(login_required, name='dispatch')
class MateriaRedacaoView(TemplateView):
    template_name = 'core/materia-redacao.html'


# ---------------------------------------------------------------------------
# Ferramentas de estudo — área logada
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class SimuladosView(TemplateView):
    template_name = 'core/simulados.html'


@method_decorator(login_required, name='dispatch')
class FlashcardsView(TemplateView):
    template_name = 'core/flashcards.html'


@method_decorator(login_required, name='dispatch')
class PomodoroView(TemplateView):
    template_name = 'core/pomodoro.html'


@method_decorator(login_required, name='dispatch')
class CronogramaView(TemplateView):
    template_name = 'core/cronograma.html'


@method_decorator(login_required, name='dispatch')
class RedacaoIAView(TemplateView):
    template_name = 'core/redacao-ia.html'
