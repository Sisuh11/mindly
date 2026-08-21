from django.db import models
from django.contrib.auth.models import User

AREAS_CONHECIMENTO = [
    ('LC', 'Linguagens e Códigos'),
    ('CH', 'Ciências Humanas'),
    ('CN', 'Ciências da Natureza'),
    ('MT', 'Matemática'),
]

class PerfilUsuario(models.Model):
    """
    Perfil estendido do usuário, armazenando progresso, gamificação e dados de estudo.
    Criado automaticamente via signal quando um User é criado.
    """
    AVATAR_CHOICES = [
        ('preset', 'Avatar Preset'),
        ('foto', 'Foto de Perfil'),
    ]
    usuario = models.OneToOneField(User, on_delete=models.CASCADE)
    xp_atual = models.PositiveIntegerField(default=0)
    nivel = models.PositiveIntegerField(default=1)
    dias_foco = models.PositiveIntegerField(default=0)
    avatar_tipo = models.CharField(max_length=10, choices=AVATAR_CHOICES, default='preset')
    avatar_preset_id = models.CharField(max_length=50, null=True, blank=True)
    foto = models.ImageField(upload_to='avatares/', null=True, blank=True)
    ultimo_dia_com_xp = models.DateField(null=True, blank=True)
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
    simulado = models.ForeignKey(Simulado, on_delete=models.CASCADE, related_name='resultados_area', null=True, blank=True)
    tentativa = models.ForeignKey('TentativaSimulado', on_delete=models.CASCADE, related_name='resultados_area', null=True, blank=True)
    area = models.CharField(max_length=2, choices=AREAS_CONHECIMENTO)
    acertos = models.PositiveIntegerField(default=0)
    total_questoes = models.PositiveIntegerField(default=45)

    def __str__(self):
        nome = self.simulado.titulo if self.simulado else (f"Tentativa #{self.tentativa_id}" if self.tentativa else "Sem ref")
        return f"{nome} - {self.get_area_display()} ({self.acertos}/{self.total_questoes})"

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

class Materia(models.Model):
    nome = models.CharField(max_length=100)
    area = models.CharField(max_length=2, choices=AREAS_CONHECIMENTO)
    slug = models.SlugField(unique=True)

    def __str__(self):
        return self.nome

class Questao(models.Model):
    DIFICULDADE = [
        ('facil', 'Fácil'),
        ('media', 'Média'),
        ('dificil', 'Difícil'),
    ]
    materia = models.ForeignKey(Materia, on_delete=models.CASCADE, related_name='questoes')
    dificuldade = models.CharField(max_length=10, choices=DIFICULDADE, default='media')
    enunciado = models.TextField()
    explicacao = models.TextField(null=True, blank=True)

    def __str__(self):
        return f"Questão {self.id} - {self.materia.nome}"

class Alternativa(models.Model):
    questao = models.ForeignKey(Questao, on_delete=models.CASCADE, related_name='alternativas')
    texto = models.TextField()
    correta = models.BooleanField(default=False)



    def __str__(self):
        return f"Alternativa {self.id} ({'Correta' if self.correta else 'Incorreta'})"

class SimuladoDefinicao(models.Model):
    titulo = models.CharField(max_length=200)
    area = models.CharField(max_length=2, choices=AREAS_CONHECIMENTO, null=True, blank=True)
    dificuldade = models.CharField(max_length=10, choices=Questao.DIFICULDADE, default='media')
    descricao = models.TextField()
    numero_questoes = models.PositiveIntegerField(default=10)
    tempo_estimado_minutos = models.PositiveIntegerField(default=30)

    def __str__(self):
        return self.titulo

class TentativaSimulado(models.Model):
    STATUS = [
        ('em_andamento', 'Em Andamento'),
        ('concluido', 'Concluído'),
    ]
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tentativas_simulado')
    simulado_definicao = models.ForeignKey(SimuladoDefinicao, on_delete=models.CASCADE, related_name='tentativas')
    status = models.CharField(max_length=20, choices=STATUS, default='em_andamento')
    etapa_atual = models.PositiveSmallIntegerField(default=1, help_text="1 ou 2 (para Simulação Real)")
    questoes_ordem = models.JSONField(
        null=True, blank=True,
        help_text="Lista de {questao_id, alternativas_ids} em ordem embaralhada. Gerada ao iniciar."
    )
    iniciado_em = models.DateTimeField(auto_now_add=True)
    concluido_em = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Tentativa {self.id} - {self.simulado_definicao.titulo} ({self.usuario.username})"

class RespostaSimulado(models.Model):
    tentativa = models.ForeignKey(TentativaSimulado, on_delete=models.CASCADE, related_name='respostas')
    questao = models.ForeignKey(Questao, on_delete=models.CASCADE)
    alternativa_escolhida = models.ForeignKey(Alternativa, on_delete=models.CASCADE, null=True, blank=True)
    correta = models.BooleanField(default=False)

    def __str__(self):
        return f"Resposta {self.id} - Tentativa {self.tentativa.id}"

class RegistroXP(models.Model):
    ORIGENS = [
        ('simulado', 'Simulado'),
        ('flashcard', 'Flashcard'),
        ('jogo', 'Mindly Game'),
    ]
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='registros_xp')
    quantidade = models.IntegerField()
    origem = models.CharField(max_length=20, choices=ORIGENS)
    criado_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.quantidade} XP - {self.get_origem_display()} ({self.usuario.username})"

class SessaoFlashcard(models.Model):
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name='sessao_flashcard')
    data_ciclo_atual = models.DateField(
        null=True, blank=True,
        help_text="Data em que o ciclo de resets atual começou. Zera o contador quando muda o dia."
    )
    contador_resets_ciclo_atual = models.PositiveIntegerField(default=0)
    ultima_concessao_xp_pos_limite = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Sessão Flashcard - {self.usuario.username}"

class RespostaFlashcard(models.Model):
    RESULTADOS = [
        ('facil', 'Fácil'),
        ('medio', 'Médio'),
        ('dificil', 'Difícil'),
    ]
    sessao = models.ForeignKey(SessaoFlashcard, on_delete=models.CASCADE, related_name='respostas')
    questao = models.ForeignKey(Questao, on_delete=models.CASCADE, related_name='respostas_flashcard')
    resultado = models.CharField(max_length=10, choices=RESULTADOS)
    criado_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Resposta Flashcard {self.id} - {self.get_resultado_display()}"

class MindlyGameSessao(models.Model):
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name='mindly_game_sessao')
    ultima_jogada_em = models.DateTimeField(null=True, blank=True)
    melhor_pontuacao = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"Mindly Game - {self.usuario.username}"
