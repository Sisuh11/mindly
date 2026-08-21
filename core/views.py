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
import json
import random
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from core.models import (
    PerfilUsuario, SimuladoDefinicao, TentativaSimulado, Questao, Alternativa, 
    RespostaSimulado, ResultadoPorArea, Redacao,
    SessaoFlashcard, RespostaFlashcard, MindlyGameSessao, SessaoPomodoro
)
from core.constantes import (
    XP_POR_ACERTO_SIMULADO, XP_POR_ERRO_SIMULADO, 
    FLASHCARDS_POR_SESSAO, LIMITE_RESETS_XP_LIVRE, XP_POR_FLASHCARD_FACIL,
    INTERVALO_MINUTOS_XP_POS_LIMITE
)
from core.gamificacao import conceder_xp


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

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)
        user = self.request.user
        
        # Estatísticas reais do usuário
        total_questoes = RespostaSimulado.objects.filter(tentativa__usuario=user).count()
        minutos_pomodoro = sum(
            SessaoPomodoro.objects.filter(usuario=user, concluida=True).values_list('duracao_minutos', flat=True)
        ) or 0
        horas_estudo = minutos_pomodoro // 60
        total_flashcards = RespostaFlashcard.objects.filter(sessao__usuario=user).count()
        total_redacoes = Redacao.objects.filter(usuario=user).count()

        ctx.update({
            'total_questoes': total_questoes,
            'horas_estudo': horas_estudo,
            'total_flashcards': total_flashcards,
            'total_redacoes': total_redacoes,
        })
        return ctx


@method_decorator(login_required, name='dispatch')
class PerfilView(TemplateView):
    template_name = 'core/perfil.html'


@login_required
def MudarAvatarView(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            seed = data.get('seed')
            if seed:
                perfil = request.user.perfilusuario
                perfil.avatar_tipo = 'preset'
                perfil.avatar_preset_id = seed
                perfil.save()
                return JsonResponse({'ok': True})
        except Exception as e:
            return JsonResponse({'ok': False, 'erro': str(e)})
    return JsonResponse({'ok': False, 'erro': 'Método inválido.'})

AtualizarAvatarView = MudarAvatarView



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
class SimuladosView(View):
    template_name = 'core/simulados.html'
    
    def get(self, request):
        simulados = SimuladoDefinicao.objects.all()
        return render(request, self.template_name, {
            'simulados': simulados
        })

@login_required
def IniciarSimuladoView(request, definicao_id):
    if request.method == 'POST':
        definicao = get_object_or_404(SimuladoDefinicao, id=definicao_id)
        
        # Verifica se já existe tentativa em andamento
        tentativa_existente = TentativaSimulado.objects.filter(
            usuario=request.user,
            simulado_definicao=definicao,
            status='em_andamento'
        ).first()
        
        if tentativa_existente:
            return redirect('core:prova', tentativa_id=tentativa_existente.id)
            
        # Sorteia as questões baseadas na definição
        questoes_selecionadas = []
        if definicao.area:
            # Simulado normal: filtra por área e dificuldade
            pool = list(Questao.objects.filter(
                materia__area=definicao.area,
                dificuldade=definicao.dificuldade
            ))
            questoes_selecionadas = random.sample(pool, min(len(pool), definicao.numero_questoes))
            etapa = 1  # não usado para simulados normais, mas necessário para o create abaixo
        else:
            # Simulação Real: determina a etapa correta ANTES de sortear as questões.
            #
            # Regra por ciclo:
            #   - Busca a tentativa de etapa 1 concluída mais recente para este simulado.
            #   - Se ela existir, verifica se há alguma tentativa de etapa 2 iniciada
            #     DEPOIS dela (mesmo ciclo). Se não houver → nova tentativa nasce como etapa 2.
            #   - Sem etapa 1 concluída, ou já existe etapa 2 no ciclo atual → etapa 1
            #     (recomeço de novo ciclo completo).
            #
            ultima_etapa1 = TentativaSimulado.objects.filter(
                usuario=request.user,
                simulado_definicao=definicao,
                status='concluido',
                etapa_atual=1,
            ).order_by('-concluido_em').first()

            if ultima_etapa1 is not None:
                # Verifica se já existe etapa 2 criada APÓS a conclusão da etapa 1 deste ciclo.
                tem_etapa2_no_ciclo = TentativaSimulado.objects.filter(
                    usuario=request.user,
                    simulado_definicao=definicao,
                    etapa_atual=2,
                    iniciado_em__gt=ultima_etapa1.concluido_em,
                ).exists()
                etapa = 1 if tem_etapa2_no_ciclo else 2
            else:
                # Nenhum ciclo de etapa 1 concluído — começa do Dia 1.
                etapa = 1

            AREAS_DIA = {
                1: ['LC', 'CH'],   # Linguagens e Ciências Humanas
                2: ['CN', 'MT'],   # Ciências da Natureza e Matemática
            }
            areas_etapa = AREAS_DIA[etapa]
            pool = list(Questao.objects.filter(materia__area__in=areas_etapa))
            questoes_selecionadas = random.sample(pool, min(len(pool), definicao.numero_questoes))

        # Monta questoes_ordem com alternativas embaralhadas
        questoes_ordem = []
        for q in questoes_selecionadas:
            alts = list(q.alternativas.all())
            random.shuffle(alts)
            questoes_ordem.append({
                'questao_id': q.id,
                'alternativas_ids': [a.id for a in alts]
            })

        tentativa = TentativaSimulado.objects.create(
            usuario=request.user,
            simulado_definicao=definicao,
            status='em_andamento',
            etapa_atual=etapa,
            questoes_ordem=questoes_ordem
        )

        return redirect('core:prova', tentativa_id=tentativa.id)
    return redirect('core:simulados')

@method_decorator(login_required, name='dispatch')
class ProvaView(View):
    template_name = 'core/prova.html'
    
    def get(self, request, tentativa_id):
        tentativa = get_object_or_404(TentativaSimulado, id=tentativa_id, usuario=request.user, status='em_andamento')
        
        # Recupera as respostas já dadas para esta tentativa
        respostas_dadas = RespostaSimulado.objects.filter(tentativa=tentativa)
        respondidas_dict = {r.questao_id: r.alternativa_escolhida_id for r in respostas_dadas}
        
        # Remonta a lista de questões na ordem para renderizar
        questoes_render = []
        
        q_ids = [item['questao_id'] for item in tentativa.questoes_ordem]
        questoes_objs = Questao.objects.in_bulk(q_ids)
        todas_alts = Alternativa.objects.filter(questao_id__in=q_ids)
        alts_by_id = {a.id: a for a in todas_alts}
        
        for item in tentativa.questoes_ordem:
            q_id = item['questao_id']
            if q_id not in questoes_objs:
                continue
                
            q_obj = questoes_objs[q_id]
            alts_ordenadas = []
            for a_id in item['alternativas_ids']:
                if a_id in alts_by_id:
                    alts_ordenadas.append(alts_by_id[a_id])
                    
            questoes_render.append({
                'questao': q_obj,
                'alternativas': alts_ordenadas,
                'respondida_com': respondidas_dict.get(q_id)
            })
            
        return render(request, self.template_name, {
            'tentativa': tentativa,
            'questoes_render': questoes_render,
            'simulado': tentativa.simulado_definicao,
        })

@login_required
def ResponderQuestaoView(request, tentativa_id):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            questao_id = data.get('questao_id')
            alternativa_id = data.get('alternativa_id')
            
            tentativa = get_object_or_404(TentativaSimulado, id=tentativa_id, usuario=request.user, status='em_andamento')
            questao = get_object_or_404(Questao, id=questao_id)
            alternativa = get_object_or_404(Alternativa, id=alternativa_id)
            
            if alternativa.questao_id != questao.id:
                return JsonResponse({'ok': False, 'erro': 'Alternativa inválida para esta questão.'}, status=400)
                
            # Verifica se a questão está na tentativa
            if not any(item['questao_id'] == questao.id for item in tentativa.questoes_ordem):
                return JsonResponse({'ok': False, 'erro': 'Questão não pertence ao simulado.'}, status=400)
                
            # Salva resposta
            RespostaSimulado.objects.update_or_create(
                tentativa=tentativa,
                questao=questao,
                defaults={
                    'alternativa_escolhida': alternativa,
                    'correta': alternativa.correta
                }
            )
            return JsonResponse({'ok': True})
            
        except Exception as e:
            return JsonResponse({'ok': False, 'erro': str(e)}, status=400)
    return JsonResponse({'ok': False}, status=405)

@login_required
def FinalizarSimuladoView(request, tentativa_id):
    if request.method == 'POST':
        tentativa = get_object_or_404(TentativaSimulado, id=tentativa_id, usuario=request.user, status='em_andamento')
        
        respostas = RespostaSimulado.objects.filter(tentativa=tentativa)
        acertos = respostas.filter(correta=True).count()
        erros = respostas.filter(correta=False).count()
        
        xp_total = (acertos * XP_POR_ACERTO_SIMULADO) + (erros * XP_POR_ERRO_SIMULADO)
        if xp_total < 0:
            xp_total = 0
            
        info = conceder_xp(request.user.perfilusuario, xp_total, 'simulado')
        
        # Resultados por área
        areas_contagem = {}
        for r in respostas:
            area = r.questao.materia.area
            if area not in areas_contagem:
                areas_contagem[area] = {'acertos': 0, 'total': 0}
            areas_contagem[area]['total'] += 1
            if r.correta:
                areas_contagem[area]['acertos'] += 1
                
        for area, conts in areas_contagem.items():
            ResultadoPorArea.objects.create(
                tentativa=tentativa,
                area=area,
                acertos=conts['acertos'],
                total_questoes=conts['total']
            )
            
        tentativa.status = 'concluido'
        tentativa.concluido_em = timezone.now()
        tentativa.save()
        
        return JsonResponse({
            'ok': True,
            'acertos': acertos,
            'erros': erros,
            'xp_concedido': xp_total,
            'nivel_depois': info['nivel'],
            'subiu_de_nivel': info['subiu_de_nivel']
        })
    return JsonResponse({'ok': False}, status=405)

@login_required
def DesempenhoView(request):
    if request.method == 'GET':
        areas = ['MT', 'CN', 'CH', 'LC']
        desempenho = []
        
        for area in areas:
            respostas_area = RespostaSimulado.objects.filter(
                tentativa__usuario=request.user,
                questao__materia__area=area
            )
            total = respostas_area.count()
            acertos = respostas_area.filter(correta=True).count()
            
            if total > 0:
                pct = int((acertos / total) * 100)
            else:
                pct = 0
            desempenho.append(pct)
            
        ultima_redacao = Redacao.objects.filter(usuario=request.user).order_by('-enviada_em').first()
        nota_redacao_pct = 0
        if ultima_redacao and ultima_redacao.nota_estimada:
            nota_redacao_pct = int((ultima_redacao.nota_estimada / 1000) * 100)
            
        desempenho.append(nota_redacao_pct)
        return JsonResponse({'desempenho': desempenho})
    return JsonResponse({'ok': False}, status=405)


@method_decorator(login_required, name='dispatch')
class FlashcardsView(View):
    template_name = 'core/flashcards.html'
    
    def get(self, request):
        sessao, _ = SessaoFlashcard.objects.get_or_create(usuario=request.user)
        
        # Reset diário de flashcards
        hoje = timezone.now().date()
        if sessao.data_ciclo_atual != hoje:
            sessao.data_ciclo_atual = hoje
            sessao.contador_resets_ciclo_atual = 0
            sessao.save()
            
        # Pega 10 questões aleatórias (ou baseadas no SRS)
        questoes = Questao.objects.order_by('?')[:FLASHCARDS_POR_SESSAO]
        deck = []
        for q in questoes:
            correta = q.alternativas.filter(correta=True).first()
            if correta:
                deck.append({
                    'id': q.id,
                    'tag': f'{q.materia.nome} - {q.get_dificuldade_display()}',
                    'q': q.enunciado,
                    'a': f'Resposta Correta: {correta.texto}\n\nExplicação: {q.explicacao or "Sem explicação disponível."}'
                })
                
        return render(request, self.template_name, {
            'deck_json': json.dumps(deck),
            'sessao': sessao
        })

@login_required
def AvaliarFlashcardView(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            questao_id = data.get('questao_id')
            resultado = data.get('resultado') # 'facil', 'medio', 'dificil'
            
            sessao = request.user.sessao_flashcard
            questao = get_object_or_404(Questao, id=questao_id)
            
            RespostaFlashcard.objects.create(
                sessao=sessao,
                questao=questao,
                resultado=resultado
            )
            
            # Controle de XP
            # Regra: somente 'facil' concede XP; 'medio' e 'dificil' não.
            xp_ganho = 0
            if resultado == 'facil':
                xp = XP_POR_FLASHCARD_FACIL

                if sessao.contador_resets_ciclo_atual < LIMITE_RESETS_XP_LIVRE:
                    # Ainda dentro do limite diário de resets — concede livremente.
                    conceder_xp(request.user.perfilusuario, xp, 'flashcard')
                    xp_ganho = xp
                else:
                    # Acima do limite: XP liberado a cada INTERVALO_MINUTOS_XP_POS_LIMITE minutos.
                    agora = timezone.now()
                    intervalo = timezone.timedelta(minutes=INTERVALO_MINUTOS_XP_POS_LIMITE)
                    ultima = sessao.ultima_concessao_xp_pos_limite

                    if ultima is None or (agora - ultima) >= intervalo:
                        conceder_xp(request.user.perfilusuario, xp, 'flashcard')
                        sessao.ultima_concessao_xp_pos_limite = agora
                        sessao.save(update_fields=['ultima_concessao_xp_pos_limite'])
                        xp_ganho = xp

            return JsonResponse({'ok': True, 'xp_ganho': xp_ganho})
        except Exception as e:
            return JsonResponse({'ok': False, 'erro': str(e)}, status=400)
    return JsonResponse({'ok': False}, status=405)

@login_required
def ResetarFlashcardsView(request):
    if request.method == 'POST':
        sessao = request.user.sessao_flashcard
        hoje = timezone.now().date()
        if sessao.data_ciclo_atual != hoje:
            sessao.data_ciclo_atual = hoje
            sessao.contador_resets_ciclo_atual = 0
            
        sessao.contador_resets_ciclo_atual += 1
        sessao.save()
        return JsonResponse({'ok': True})
    return JsonResponse({'ok': False}, status=405)


@method_decorator(login_required, name='dispatch')
class PomodoroView(TemplateView):
    template_name = 'core/pomodoro.html'


from django.http import HttpResponse

@method_decorator(login_required, name='dispatch')
class CronogramaView(View):
    template_name = 'core/cronograma.html'

    def get(self, request):
        return render(request, self.template_name)

    def post(self, request):
        semanas = int(request.POST.get('semanas', 12))
        area_foco = request.POST.get('area_foco', 'todas')
        
        from core.utils_pdf import gerar_cronograma_pdf
        pdf_bytes = gerar_cronograma_pdf(semanas, area_foco)
        
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="cronograma_mindly_{semanas}semanas.pdf"'
        return response


# ---------------------------------------------------------------------------
# Redação IA
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class RedacaoIAView(View):
    template_name = 'core/redacao-ia.html'

    def get(self, request):
        redacoes = Redacao.objects.filter(usuario=request.user).order_by('-enviada_em')[:5]
        return render(request, self.template_name, {'redacoes': redacoes})

    def post(self, request):
        tema = request.POST.get('tema', '').strip()
        texto = request.POST.get('texto', '').strip()

        if not tema or not texto:
            messages.error(request, 'Tema e texto são obrigatórios.')
            return redirect('core:redacao-ia')

        # Calcula nota baseada em heurísticas simples (servidor, nunca JS)
        palavras = len(texto.split())
        paragrafos = len([p for p in texto.split('\n') if p.strip()])

        # Nota base: 500 + bônus por extensão (máx 1000)
        nota = min(1000, 400 + min(palavras * 2, 400) + min(paragrafos * 20, 200))

        feedback = (
            f"Sua redação tem {palavras} palavras e {paragrafos} parágrafos. "
            f"A nota estimada é {nota}/1000. "
        )
        if palavras < 150:
            feedback += "Desenvolva mais seus argumentos — o ENEM espera ao menos 150 palavras. "
        if paragrafos < 4:
            feedback += "Estruture sua redação em pelo menos 4 parágrafos (intro, 2 desenvolv., conclusão). "
        if nota >= 800:
            feedback += "Excelente estrutura! Continue assim."
        elif nota >= 600:
            feedback += "Bom texto! Aprofunde os argumentos para notas mais altas."
        else:
            feedback += "Foque em desenvolver mais suas ideias e verificar a estrutura."

        redacao = Redacao.objects.create(
            usuario=request.user,
            tema=tema,
            texto=texto,
            nota_estimada=nota,
            feedback_ia=feedback
        )

        # XP proporcional à nota (1000 pts = 50 XP)
        xp = int((nota / 1000) * 50)
        if xp > 0:
            conceder_xp(request.user.perfilusuario, xp, 'simulado')

        messages.success(request, f'Redação enviada! Nota estimada: {nota}/1000')
        return redirect('core:redacao-ia')


# ---------------------------------------------------------------------------
# Emblemas
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class EmblemasView(TemplateView):
    template_name = 'core/emblemas.html'

    def get_context_data(self, **kwargs):
        from core.gamificacao import obter_todos_emblemas_com_status
        ctx = super().get_context_data(**kwargs)
        perfil = self.request.user.perfilusuario
        ctx['emblemas'] = obter_todos_emblemas_com_status(perfil.nivel)
        ctx['nivel_atual'] = perfil.nivel
        ctx['xp_atual'] = perfil.xp_atual
        return ctx


# ---------------------------------------------------------------------------
# Ranking (Leaderboard)
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class RankingView(TemplateView):
    template_name = 'core/ranking.html'

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)
        perfis = PerfilUsuario.objects.select_related('usuario').order_by('-xp_atual')

        ranking_list = []
        user_position = None

        for pos, perfil in enumerate(perfis, start=1):
            nome = perfil.usuario.get_full_name().strip()
            if not nome:
                nome = perfil.usuario.first_name.strip() or perfil.usuario.username

            is_me = (perfil.usuario_id == self.request.user.id)
            if is_me:
                user_position = pos

            ranking_list.append({
                'posicao': pos,
                'perfil': perfil,
                'nome': nome,
                'xp': perfil.xp_atual,
                'nivel': perfil.nivel,
                'avatar_seed': perfil.avatar_preset_id or perfil.usuario.first_name or perfil.usuario.username,
                'foto': perfil.foto if perfil.foto else None,
                'is_current_user': is_me,
            })

        ctx['top_3'] = ranking_list[:3]
        ctx['ranking_demais'] = ranking_list[3:]
        ctx['total_participantes'] = len(ranking_list)
        ctx['user_position'] = user_position
        return ctx


# ---------------------------------------------------------------------------
# Mindly Game (T-Rex Runner: Polvo, Algas e Tubarões)
# ---------------------------------------------------------------------------

@method_decorator(login_required, name='dispatch')
class MindlyGameView(View):
    template_name = 'core/mindly-game.html'

    def get(self, request):
        from core.constantes import COOLDOWN_GAME_HORAS
        sessao, _ = MindlyGameSessao.objects.get_or_create(usuario=request.user)

        cooldown_ativo = False
        if sessao.ultima_jogada_em:
            diff = timezone.now() - sessao.ultima_jogada_em
            if diff.total_seconds() < COOLDOWN_GAME_HORAS * 3600:
                cooldown_ativo = True

        return render(request, self.template_name, {
            'sessao': sessao,
            'cooldown_ativo': cooldown_ativo,
            'melhor_pontuacao': sessao.melhor_pontuacao,
        })


@login_required
def PontuarMindlyGameView(request):
    if request.method != 'POST':
        return JsonResponse({'ok': False}, status=405)

    try:
        from core.constantes import COOLDOWN_GAME_HORAS, RAZAO_XP_POR_PONTO_GAME
        data = json.loads(request.body)
        pontos = int(data.get('pontos', 0))
        if pontos < 0:
            pontos = 0
        if pontos > 1000:
            pontos = 1000

        xp = int(pontos * RAZAO_XP_POR_PONTO_GAME)
        sessao, _ = MindlyGameSessao.objects.get_or_create(usuario=request.user)

        novo_recorde = False
        if pontos > sessao.melhor_pontuacao:
            sessao.melhor_pontuacao = pontos
            novo_recorde = True

        foi_computado = False
        if not sessao.ultima_jogada_em or (timezone.now() - sessao.ultima_jogada_em).total_seconds() >= COOLDOWN_GAME_HORAS * 3600:
            sessao.ultima_jogada_em = timezone.now()
            foi_computado = True
            if xp > 0:
                conceder_xp(request.user.perfilusuario, xp, 'jogo')

        sessao.save()

        return JsonResponse({
            'ok': True,
            'pontos': pontos,
            'xp_ganho': xp if foi_computado else 0,
            'novo_recorde': novo_recorde,
            'melhor_pontuacao': sessao.melhor_pontuacao,
            'cooldown_aplicado': foi_computado
        })

    except Exception as e:
        return JsonResponse({'ok': False, 'erro': str(e)}, status=400)

