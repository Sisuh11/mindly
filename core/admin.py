from django.contrib import admin
from django.core.exceptions import ValidationError
from django.forms.models import BaseInlineFormSet
from .models import (
    PerfilUsuario, SessaoPomodoro, Simulado, ResultadoPorArea, RevisaoFlashcard, Redacao,
    Materia, Questao, Alternativa, SimuladoDefinicao, TentativaSimulado, RespostaSimulado,
    RegistroXP, SessaoFlashcard, RespostaFlashcard, MindlyGameSessao
)

@admin.register(PerfilUsuario)
class PerfilUsuarioAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'nivel', 'xp_atual', 'dias_foco', 'avatar_tipo', 'ultimo_dia_com_xp')
    list_filter = ('nivel', 'avatar_tipo')
    search_fields = ('usuario__username', 'usuario__email')

@admin.register(SessaoPomodoro)
class SessaoPomodoroAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'duracao_minutos', 'concluida', 'data_sessao')
    list_filter = ('concluida', 'data_sessao')
    search_fields = ('usuario__username',)

@admin.register(Simulado)
class SimuladoAdmin(admin.ModelAdmin):
    list_display = ('titulo', 'usuario', 'nota_total', 'data_realizacao')
    list_filter = ('data_realizacao',)
    search_fields = ('titulo', 'usuario__username')

@admin.register(ResultadoPorArea)
class ResultadoPorAreaAdmin(admin.ModelAdmin):
    list_display = ('simulado', 'area', 'acertos', 'total_questoes')
    list_filter = ('area',)
    search_fields = ('simulado__titulo', 'simulado__usuario__username')

@admin.register(RevisaoFlashcard)
class RevisaoFlashcardAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'frente', 'acertos', 'erros', 'proxima_revisao')
    list_filter = ('proxima_revisao', 'criado_em')
    search_fields = ('frente', 'verso', 'usuario__username')

@admin.register(Redacao)
class RedacaoAdmin(admin.ModelAdmin):
    list_display = ('tema', 'usuario', 'nota_estimada', 'enviada_em')
    list_filter = ('enviada_em',)
    search_fields = ('tema', 'usuario__username')

@admin.register(Materia)
class MateriaAdmin(admin.ModelAdmin):
    list_display = ('nome', 'area', 'slug')
    list_filter = ('area',)
    search_fields = ('nome', 'slug')
    prepopulated_fields = {'slug': ('nome',)}

class AlternativaInlineFormSet(BaseInlineFormSet):
    def clean(self):
        super().clean()
        
        # Ignorar validação se o formset tiver erros em forms individuais
        if any(self.errors):
            return
            
        corretas = 0
        total_validas = 0
        for form in self.forms:
            if self.can_delete and self._should_delete_form(form):
                continue
            
            # Se o formulário tiver algum dado preenchido (não está vazio)
            if form.cleaned_data and form.cleaned_data.get('texto'):
                total_validas += 1
                if form.cleaned_data.get('correta', False):
                    corretas += 1
                    
        if total_validas > 0 and corretas != 1:
            raise ValidationError("Toda questão precisa ter exatamente uma alternativa correta cadastrada.")

class AlternativaInline(admin.TabularInline):
    model = Alternativa
    formset = AlternativaInlineFormSet
    extra = 5

@admin.register(Questao)
class QuestaoAdmin(admin.ModelAdmin):
    list_display = ('id', 'materia', 'dificuldade', 'enunciado')
    list_filter = ('materia', 'dificuldade')
    search_fields = ('enunciado',)
    inlines = [AlternativaInline]

@admin.register(SimuladoDefinicao)
class SimuladoDefinicaoAdmin(admin.ModelAdmin):
    list_display = ('titulo', 'area', 'dificuldade', 'numero_questoes', 'tempo_estimado_minutos')
    list_filter = ('area', 'dificuldade')
    search_fields = ('titulo', 'descricao')

@admin.register(TentativaSimulado)
class TentativaSimuladoAdmin(admin.ModelAdmin):
    list_display = ('simulado_definicao', 'usuario', 'status', 'iniciado_em', 'concluido_em')
    list_filter = ('status', 'iniciado_em')
    search_fields = ('simulado_definicao__titulo', 'usuario__username')

@admin.register(RespostaSimulado)
class RespostaSimuladoAdmin(admin.ModelAdmin):
    list_display = ('tentativa', 'questao', 'correta')
    list_filter = ('correta',)
    search_fields = ('tentativa__usuario__username', 'questao__enunciado')

@admin.register(RegistroXP)
class RegistroXPAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'quantidade', 'origem', 'criado_em')
    list_filter = ('origem', 'criado_em')
    search_fields = ('usuario__username',)

@admin.register(SessaoFlashcard)
class SessaoFlashcardAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'contador_resets_ciclo_atual')
    search_fields = ('usuario__username',)

@admin.register(RespostaFlashcard)
class RespostaFlashcardAdmin(admin.ModelAdmin):
    list_display = ('sessao', 'questao', 'resultado', 'criado_em')
    list_filter = ('resultado', 'criado_em')
    search_fields = ('sessao__usuario__username',)

@admin.register(MindlyGameSessao)
class MindlyGameSessaoAdmin(admin.ModelAdmin):
    list_display = ('usuario', 'melhor_pontuacao', 'ultima_jogada_em')
    search_fields = ('usuario__username',)
