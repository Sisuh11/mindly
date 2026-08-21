from dataclasses import dataclass
from typing import Optional, List, Dict
from django.db import transaction
from django.utils import timezone
from core.models import PerfilUsuario, RegistroXP

@dataclass
class NivelInfo:
    nivel: int
    xp_no_nivel_atual: int
    xp_para_proximo_nivel: int
    xp_total: int

@dataclass
class EmblemaInfo:
    nivel_minimo: int
    nome: str
    cor: str

@dataclass
class ResultadoConcessao:
    xp_concedido: int
    nivel_antes: int
    nivel_depois: int
    subiu_de_nivel: bool
    emblema_atual: Optional[EmblemaInfo]

def _custo_nivel(nivel_partida: int) -> int:
    if nivel_partida == 1: return 100
    if nivel_partida == 2: return 300
    if nivel_partida == 3: return 500
    if nivel_partida == 4: return 800
    if nivel_partida == 5: return 1000
    if nivel_partida == 6: return 1500
    if 7 <= nivel_partida <= 9: return 2000
    if 10 <= nivel_partida <= 20: return 3000
    if 21 <= nivel_partida <= 30: return 3200
    if 31 <= nivel_partida <= 40: return 3400
    if 41 <= nivel_partida <= 50: return 3700
    if 51 <= nivel_partida <= 60: return 4000
    if 61 <= nivel_partida <= 70: return 4500
    if 71 <= nivel_partida <= 80: return 5000
    if 81 <= nivel_partida <= 90: return 5500
    if 91 <= nivel_partida <= 99: return 6000
    return 0

def calcular_nivel(xp_total: int) -> NivelInfo:
    if xp_total < 0:
        xp_total = 0
        
    nivel_atual = 1
    xp_restante = xp_total
    
    while True:
        custo = _custo_nivel(nivel_atual)
        if custo == 0:
            break
            
        if xp_restante >= custo:
            xp_restante -= custo
            nivel_atual += 1
        else:
            break
            
    custo_atual = _custo_nivel(nivel_atual)
    xp_para_proximo = custo_atual - xp_restante if custo_atual > 0 else 0
            
    return NivelInfo(
        nivel=nivel_atual,
        xp_no_nivel_atual=xp_restante if custo_atual > 0 else 0,
        xp_para_proximo_nivel=xp_para_proximo,
        xp_total=xp_total
    )

EMBLEMAS_POR_NIVEL = [
    (10, 'Colecionador de XP', '#708090'),
    (20, 'Mente Curiosa', '#32CD32'),
    (30, 'Especialista em Foco', '#1E90FF'),
    (40, 'Maratonista do Saber', '#00008B'),
    (50, 'Titã do Gabarito', '#8A2BE2'),
    (60, 'Mago dos Estudos', '#FF00FF'),
    (70, 'Mestre dos Desafios', '#FF8C00'),
    (80, 'Patriarca do Vestibular', '#DC143C'),
    (90, 'Lenda da Aprovação', '#00FFFF'),
    (100, 'Campeão do Sisu', '#FFD700'),
]

def obter_emblema_atual(nivel: int) -> Optional[EmblemaInfo]:
    emblema = None
    for n_min, nome, cor in EMBLEMAS_POR_NIVEL:
        if nivel >= n_min:
            emblema = EmblemaInfo(nivel_minimo=n_min, nome=nome, cor=cor)
        else:
            break
    return emblema

def obter_todos_emblemas_com_status(nivel_atual: int) -> List[Dict]:
    resultado = []
    for n_min, nome, cor in EMBLEMAS_POR_NIVEL:
        resultado.append({
            'nivel_minimo': n_min,
            'nome': nome,
            'cor': cor,
            'desbloqueado': nivel_atual >= n_min
        })
    return resultado

def _atualizar_streak(perfil: PerfilUsuario) -> None:
    hoje = timezone.now().date()
    ultimo = perfil.ultimo_dia_com_xp
    
    if ultimo == hoje:
        return
        
    if ultimo:
        diff = (hoje - ultimo).days
        if diff == 1:
            perfil.dias_foco += 1
        else:
            perfil.dias_foco = 1
    else:
        perfil.dias_foco = 1
        
    perfil.ultimo_dia_com_xp = hoje

def conceder_xp(perfil: PerfilUsuario, quantidade: int, origem: str) -> dict:
    """Concede XP a um perfil e retorna um dict com os resultados."""
    nivel_antes = perfil.nivel

    perfil.xp_atual += quantidade
    if perfil.xp_atual < 0:
        perfil.xp_atual = 0

    info = calcular_nivel(perfil.xp_atual)
    nivel_depois = info.nivel
    perfil.nivel = nivel_depois

    if quantidade > 0:
        _atualizar_streak(perfil)

    with transaction.atomic():
        perfil.save()
        RegistroXP.objects.create(
            usuario=perfil.usuario,
            quantidade=quantidade,
            origem=origem
        )

    return {
        'xp_concedido': quantidade,
        'nivel_antes': nivel_antes,
        'nivel': nivel_depois,
        'subiu_de_nivel': nivel_depois > nivel_antes,
        'emblema_atual': obter_emblema_atual(nivel_depois)
    }
