from django.core.management.base import BaseCommand
from core.models import SimuladoDefinicao

class Command(BaseCommand):
    help = 'Popula o banco com os 13 simulados do Mindly'

    def handle(self, *args, **options):
        
        # 13 Simulados
        simulados_config = [
            # Fáceis
            {'titulo': 'Treino de Base: Matemática', 'descricao': '10 questões iniciais para aquecimento em MT.', 'area': 'MT', 'dificuldade': 'facil', 'numero_questoes': 10, 'tempo_estimado_minutos': 15},
            {'titulo': 'Treino de Base: Linguagens', 'descricao': '10 questões iniciais para aquecimento em LC.', 'area': 'LC', 'dificuldade': 'facil', 'numero_questoes': 10, 'tempo_estimado_minutos': 15},
            {'titulo': 'Treino de Base: Humanas', 'descricao': '10 questões iniciais para aquecimento em CH.', 'area': 'CH', 'dificuldade': 'facil', 'numero_questoes': 10, 'tempo_estimado_minutos': 15},
            {'titulo': 'Treino de Base: Natureza', 'descricao': '10 questões iniciais para aquecimento em CN.', 'area': 'CN', 'dificuldade': 'facil', 'numero_questoes': 10, 'tempo_estimado_minutos': 15},
            
            # Médios
            {'titulo': 'Nível Médio: Matemática', 'descricao': '20 questões nível médio em MT.', 'area': 'MT', 'dificuldade': 'media', 'numero_questoes': 20, 'tempo_estimado_minutos': 30},
            {'titulo': 'Nível Médio: Linguagens', 'descricao': '20 questões nível médio em LC.', 'area': 'LC', 'dificuldade': 'media', 'numero_questoes': 20, 'tempo_estimado_minutos': 30},
            {'titulo': 'Nível Médio: Humanas', 'descricao': '20 questões nível médio em CH.', 'area': 'CH', 'dificuldade': 'media', 'numero_questoes': 20, 'tempo_estimado_minutos': 30},
            {'titulo': 'Nível Médio: Natureza', 'descricao': '20 questões nível médio em CN.', 'area': 'CN', 'dificuldade': 'media', 'numero_questoes': 20, 'tempo_estimado_minutos': 30},

            # Difíceis
            {'titulo': 'Modo Difícil: Matemática', 'descricao': '30 questões nível avançado em MT.', 'area': 'MT', 'dificuldade': 'dificil', 'numero_questoes': 30, 'tempo_estimado_minutos': 45},
            {'titulo': 'Modo Difícil: Linguagens', 'descricao': '30 questões nível avançado em LC.', 'area': 'LC', 'dificuldade': 'dificil', 'numero_questoes': 30, 'tempo_estimado_minutos': 45},
            {'titulo': 'Modo Difícil: Humanas', 'descricao': '30 questões nível avançado em CH.', 'area': 'CH', 'dificuldade': 'dificil', 'numero_questoes': 30, 'tempo_estimado_minutos': 45},
            {'titulo': 'Modo Difícil: Natureza', 'descricao': '30 questões nível avançado em CN.', 'area': 'CN', 'dificuldade': 'dificil', 'numero_questoes': 30, 'tempo_estimado_minutos': 45},

            # Simulação Real (180 questões)
            # Como a Simulação Real junta múltiplas áreas e dificuldades, vamos modelar da seguinte forma:
            # area = None ou vazio indica que não é de uma área só.
            # O sistema de inicialização de prova (views.py) olhará para o título ou total de questões para 
            # gerar os 2 dias ou tratar isso como Simulação Real.
            {'titulo': 'Simulação Real ENEM', 'descricao': '180 questões inéditas divididas nos formatos do ENEM: Dia 1 e Dia 2.', 'area': None, 'dificuldade': 'dificil', 'numero_questoes': 180, 'tempo_estimado_minutos': 330},
        ]

        for s in simulados_config:
            sim, created = SimuladoDefinicao.objects.get_or_create(
                titulo=s['titulo'],
                defaults={
                    'descricao': s['descricao'],
                    'area': s['area'],
                    'dificuldade': s['dificuldade'],
                    'numero_questoes': s['numero_questoes'],
                    'tempo_estimado_minutos': s['tempo_estimado_minutos'],
                }
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f'Simulado criado: {sim.titulo}'))
            else:
                self.stdout.write(f'Simulado já existia: {sim.titulo}')

        self.stdout.write(self.style.SUCCESS('Todos os simulados foram populados!'))
