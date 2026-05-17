from django.db import models
from django.contrib.auth.models import User

class PerfilUsuario(models.Model):
    """
    Perfil estendido do usuário, armazenando progresso, gamificação e dados de estudo.
    Criado automaticamente via signal quando um User é criado.
    """
    usuario = models.OneToOneField(User, on_delete=models.CASCADE)
    xp_atual = models.PositiveIntegerField(default=0)
    nivel = models.PositiveIntegerField(default=1)
    dias_foco = models.PositiveIntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Perfil de {self.usuario.username}"

class SessaoPomodoro(models.Model):
    """
    Registra sessões de estudo utilizando a técnica Pomodoro.
    """
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessoes_pomodoro')
    duracao_minutos = models.PositiveIntegerField(help_text="Duração da sessão em minutos")
    concluida = models.BooleanField(default=False)
    data_sessao = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.usuario.username} - {self.duracao_minutos} min"

class Simulado(models.Model):
    """
    Registra os simulados realizados pelo usuário.
    """
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='simulados')
    titulo = models.CharField(max_length=200)
    nota_total = models.DecimalField(max_digits=6, decimal_places=2, default=0.0)
    data_realizacao = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.titulo} - {self.usuario.username}"

class ResultadoPorArea(models.Model):
    """
    Guarda o desempenho do usuário em áreas específicas do conhecimento em um Simulado.
    """
    AREAS = [
        ('LC', 'Linguagens e Códigos'),
        ('CH', 'Ciências Humanas'),
        ('CN', 'Ciências da Natureza'),
        ('MT', 'Matemática'),
    ]
    simulado = models.ForeignKey(Simulado, on_delete=models.CASCADE, related_name='resultados_area')
    area = models.CharField(max_length=2, choices=AREAS)
    acertos = models.PositiveIntegerField(default=0)
    total_questoes = models.PositiveIntegerField(default=45)

    def __str__(self):
        return f"{self.simulado.titulo} - {self.get_area_display()} ({self.acertos}/{self.total_questoes})"

class RevisaoFlashcard(models.Model):
    """
    Acompanha a revisão de flashcards do usuário com base em repetição espaçada.
    """
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='revisoes_flashcard')
    frente = models.TextField()
    verso = models.TextField()
    acertos = models.PositiveIntegerField(default=0)
    erros = models.PositiveIntegerField(default=0)
    proxima_revisao = models.DateField(null=True, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Flashcard de {self.usuario.username} - {self.frente[:20]}..."

class Redacao(models.Model):
    """
    Armazena as redações enviadas para correção pela IA ou professor.
    """
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='redacoes')
    tema = models.CharField(max_length=255)
    texto = models.TextField()
    nota_estimada = models.PositiveIntegerField(null=True, blank=True)
    feedback_ia = models.TextField(null=True, blank=True)
    enviada_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Redação: {self.tema[:30]}... ({self.usuario.username})"
