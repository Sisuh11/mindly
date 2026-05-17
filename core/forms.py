"""
Formulários de autenticação do Mindly.

LoginForm    — autentica pelo e-mail (campo não nativo do User padrão).
CadastroForm — cria um novo usuário com validações de nome, e-mail,
               senha e aceite obrigatório dos termos de serviço.
"""

import re

from django import forms
from django.contrib.auth import authenticate
from django.contrib.auth.models import User


# ---------------------------------------------------------------------------
# Helpers de validação
# ---------------------------------------------------------------------------

def _validar_nome_completo(nome: str) -> str:
    """
    Garante que o nome respeita as regras de negócio:
      - Apenas letras e espaços (sem números ou caracteres especiais)
      - Mínimo de 5 e máximo de 150 caracteres
      - Ao menos duas palavras (nome + sobrenome)
    """
    if len(nome) < 5:
        raise forms.ValidationError(
            'O nome deve ter pelo menos 5 caracteres.'
        )
    if len(nome) > 150:
        raise forms.ValidationError(
            'O nome não pode ultrapassar 150 caracteres.'
        )
    if not re.fullmatch(r'[A-Za-zÀ-ÿ ]+', nome):
        raise forms.ValidationError(
            'O nome deve conter apenas letras e espaços, '
            'sem números ou caracteres especiais.'
        )
    palavras = [p for p in nome.split() if p]
    if len(palavras) < 2:
        raise forms.ValidationError(
            'Informe o nome completo (nome e sobrenome).'
        )
    return nome


# ---------------------------------------------------------------------------
# LoginForm
# ---------------------------------------------------------------------------

class LoginForm(forms.Form):
    """
    Formulário de autenticação por e-mail e senha.

    O Django User usa 'username' internamente; aqui buscamos o usuário
    pelo e-mail informado antes de chamar authenticate().
    """

    email = forms.EmailField(
        label='E-mail',
        max_length=254,
        widget=forms.EmailInput(attrs={
            'class': 'form-control-custom',
            'placeholder': 'seu@email.com',
            'id': 'id_login_email',
        }),
        error_messages={
            'required': 'Informe seu e-mail.',
            'invalid': 'Digite um e-mail válido (ex: nome@dominio.com).',
        },
    )

    senha = forms.CharField(
        label='Senha',
        widget=forms.PasswordInput(attrs={
            'class': 'form-control-custom',
            'placeholder': '••••••••',
            'id': 'id_login_senha',
        }),
        error_messages={'required': 'Informe sua senha.'},
    )


    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Isolado por instância — evita vazamento de estado entre requisições
        self._usuario_autenticado = None

    def clean(self):
        dados = super().clean()
        email = dados.get('email', '').strip().lower()
        senha = dados.get('senha', '')

        if not email or not senha:
            # Erros já registrados por campo; não duplicar mensagem global.
            return dados

        try:
            usuario = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            raise forms.ValidationError(
                'E-mail ou senha incorretos. Verifique e tente novamente.'
            )

        usuario_autenticado = authenticate(
            username=usuario.username,
            password=senha,
        )
        if usuario_autenticado is None:
            raise forms.ValidationError(
                'E-mail ou senha incorretos. Verifique e tente novamente.'
            )

        self._usuario_autenticado = usuario_autenticado
        return dados

    def get_usuario(self) -> User:
        """Retorna o usuário autenticado após validação bem-sucedida."""
        return self._usuario_autenticado


# ---------------------------------------------------------------------------
# CadastroForm
# ---------------------------------------------------------------------------

class CadastroForm(forms.Form):
    """
    Formulário de criação de conta com validações completas de backend.
    """

    nome_completo = forms.CharField(
        label='Nome Completo',
        max_length=150,
        widget=forms.TextInput(attrs={
            'class': 'form-control-custom',
            'placeholder': 'Seu nome completo',
            'id': 'id_cadastro_nome',
        }),
        error_messages={'required': 'Informe seu nome completo.'},
    )

    email = forms.EmailField(
        label='E-mail',
        max_length=254,
        widget=forms.EmailInput(attrs={
            'class': 'form-control-custom',
            'placeholder': 'seu@email.com',
            'id': 'id_cadastro_email',
        }),
        error_messages={
            'required': 'Informe seu e-mail.',
            'invalid': 'Digite um e-mail válido (ex: nome@dominio.com).',
        },
    )

    senha = forms.CharField(
        label='Senha',
        widget=forms.PasswordInput(attrs={
            'class': 'form-control-custom',
            'placeholder': 'Mínimo de 8 caracteres',
            'id': 'id_cadastro_senha',
        }),
        error_messages={'required': 'Crie uma senha para sua conta.'},
    )

    aceitar_termos = forms.BooleanField(
        label='Aceito os Termos de Serviço e a Política de Privacidade',
        required=False,   # Controle manual no clean() para mensagem clara
        widget=forms.CheckboxInput(attrs={
            'class': 'form-check-input',
            'id': 'id_aceitar_termos',
        }),
    )

    # ------------------------------------------------------------------
    # Validações por campo
    # ------------------------------------------------------------------

    def clean_nome_completo(self):
        nome = self.cleaned_data.get('nome_completo', '').strip()
        return _validar_nome_completo(nome)

    def clean_email(self):
        email = self.cleaned_data.get('email', '').strip().lower()

        if User.objects.filter(email__iexact=email).exists():
            raise forms.ValidationError(
                'Este e-mail já está cadastrado. '
                'Tente fazer login ou use outro e-mail.'
            )
        return email

    def clean_senha(self):
        senha = self.cleaned_data.get('senha', '')

        if len(senha) < 8:
            raise forms.ValidationError(
                'A senha deve ter pelo menos 8 caracteres.'
            )
        return senha

    def clean_aceitar_termos(self):
        aceito = self.cleaned_data.get('aceitar_termos')

        # Validação no backend — não confiar apenas no atributo HTML 'required'
        if not aceito:
            raise forms.ValidationError(
                'Você precisa aceitar os Termos de Serviço e a '
                'Política de Privacidade para criar uma conta.'
            )
        return aceito

    # ------------------------------------------------------------------
    # Criação do usuário após validação completa
    # ------------------------------------------------------------------

    def salvar(self) -> User:
        """
        Cria e retorna o novo usuário.
        Deve ser chamado somente após is_valid() == True.
        A senha é sempre armazenada com hash seguro via create_user().
        """
        dados = self.cleaned_data
        nome_completo = dados['nome_completo']
        email = dados['email']
        senha = dados['senha']

        partes = nome_completo.split()

        # Usa o e-mail como username para garantir unicidade.
        # first_name e last_name passados diretamente — apenas 1 query no banco.
        usuario = User.objects.create_user(
            username=email,
            email=email,
            password=senha,
            first_name=partes[0].title(),
            last_name=' '.join(partes[1:]).title(),
        )
        return usuario
