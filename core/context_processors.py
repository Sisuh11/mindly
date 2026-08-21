from core.models import TentativaSimulado
from core.gamificacao import obter_emblema_atual, calcular_nivel

def dados_usuario(request):
    """
    Context processor para injetar dados básicos de gamificação e 
    estado atual do usuário em todos os templates logados.
    """
    if not request.user.is_authenticated:
        return {}
        
    try:
        perfil = request.user.perfilusuario
        
        # Calcular XP para próximo nível e progresso
        info_nivel = calcular_nivel(perfil.xp_atual)
        
        # Buscar tentativa em andamento para o botão 'Continuar Estudando'
        tentativa_em_andamento = TentativaSimulado.objects.filter(
            usuario=request.user, 
            status='em_andamento'
        ).first()
        
        emblema = obter_emblema_atual(perfil.nivel)
        
        xp_no_nivel = info_nivel.xp_no_nivel_atual
        xp_para_proximo = info_nivel.xp_para_proximo_nivel
        progresso_percent = int((xp_no_nivel / (xp_no_nivel + xp_para_proximo) * 100)) if (xp_no_nivel + xp_para_proximo) > 0 else 0
        
        return {
            'emblema_atual': emblema,
            'xp_no_nivel': xp_no_nivel,
            'xp_para_proximo': xp_para_proximo,
            'progresso_xp_percent': progresso_percent,
            'tentativa_em_andamento': tentativa_em_andamento
        }
    except Exception:
        # Fallback se o usuário de alguma forma não tiver perfil criado ainda
        return {}
