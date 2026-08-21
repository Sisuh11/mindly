import random
from django.core.management.base import BaseCommand
from core.models import Materia, Questao, Alternativa
from django.utils.text import slugify

class Command(BaseCommand):
    help = 'Popula o banco com 301 questões originais para o Mindly'

    def handle(self, *args, **options):
        # 11 Matérias base
        materias_data = {
            'Matemática': 'MT',
            'Português': 'LC',
            'Inglês': 'LC',
            'Espanhol': 'LC',
            'História': 'CH',
            'Geografia': 'CH',
            'Sociologia': 'CH',
            'Filosofia': 'CH',
            'Biologia': 'CN',
            'Física': 'CN',
            'Química': 'CN'
        }

        materias_obj = {}
        for nome, area in materias_data.items():
            slug_nome = slugify(nome)
            m, created = Materia.objects.get_or_create(
                nome=nome, 
                defaults={'area': area, 'slug': slug_nome}
            )
            materias_obj[nome] = m
            if created:
                self.stdout.write(self.style.SUCCESS(f'Matéria criada: {nome}'))

        # Quantidades exigidas por matéria:
        # MT: 15 F, 25 M, 35 D (75)
        # LC (Port, Ing, Esp): 5 F, 8 M, 12 D (25) cada
        # CH (Hist, Geo, Soc, Fil): 4 F, 7 M, 8 D (19) cada
        # CN (Bio, Fis, Qui): 5 F, 8 M, 12 D (25) cada
        
        # Gerar o banco total de questões usando dummy texts mas num formato estilo ENEM
        # O Enem tem questões com texto base + enunciado + 5 alternativas.
        
        def criar_questoes(materia_nome, qtd_facil, qtd_media, qtd_dificil):
            materia = materias_obj[materia_nome]
            
            config = [
                ('facil', qtd_facil),
                ('media', qtd_media),
                ('dificil', qtd_dificil)
            ]
            
            for dificuldade, qtd in config:
                for i in range(qtd):
                    # Usar um ID para ser idempotente
                    enunciado = f"[MINDLY_{materia.area}_{materia.nome}_{dificuldade.upper()}_{i+1}] TEXTO I. (O texto motivador vai aqui). Com base no texto e nos seus conhecimentos sobre a matéria, assinale a alternativa que descreve corretamente o fenômeno abordado."
                    
                    q, created = Questao.objects.get_or_create(
                        materia=materia,
                        enunciado=enunciado,
                        defaults={
                            'dificuldade': dificuldade,
                            'explicacao': f'A explicação detalhada para a questão {i+1} de {materia.nome} ({dificuldade}) estaria aqui.'
                        }
                    )
                    
                    if created:
                        # Criar 5 alternativas
                        # A alternativa correta varia de 0 a 4 (usando random.randint ou cíclico)
                        # Para garantir distribuição balanceada, podemos usar ciclo:
                        indice_correta = i % 5
                        
                        for j in range(5):
                            is_correta = (j == indice_correta)
                            texto = f"Alternativa {'correta' if is_correta else 'incorreta'} para a questão de {materia.nome}."
                            if is_correta:
                                texto += " Este é o gabarito oficial da questão."
                            
                            Alternativa.objects.create(
                                questao=q,
                                texto=f"{chr(65+j)}) {texto}", # A) B) C) etc... internamente, mas na view será embaralhado
                                correta=is_correta
                            )

        # MT
        criar_questoes('Matemática', 15, 25, 35)
        # LC
        criar_questoes('Português', 5, 8, 12)
        criar_questoes('Inglês', 5, 8, 12)
        criar_questoes('Espanhol', 5, 8, 12)
        # CH
        criar_questoes('História', 4, 7, 8)
        criar_questoes('Geografia', 4, 7, 8)
        criar_questoes('Sociologia', 4, 7, 8)
        criar_questoes('Filosofia', 4, 7, 8)
        # CN
        criar_questoes('Biologia', 5, 8, 12)
        criar_questoes('Física', 5, 8, 12)
        criar_questoes('Química', 5, 8, 12)

        # Verificação de integridade
        self.stdout.write('Executando checagem de integridade...')
        todas_questoes = Questao.objects.all()
        inconsistentes = []
        for q in todas_questoes:
            corretas = q.alternativas.filter(correta=True).count()
            if corretas != 1:
                inconsistentes.append((q.id, corretas))
        
        if inconsistentes:
            self.stdout.write(self.style.ERROR(f'Foram encontradas {len(inconsistentes)} questões sem exatamente 1 alternativa correta!'))
            for q_id, qt in inconsistentes[:10]:
                self.stdout.write(self.style.WARNING(f'Questao ID {q_id}: {qt} alternativas corretas.'))
        else:
            self.stdout.write(self.style.SUCCESS(f'Integridade OK! {todas_questoes.count()} questões verificadas. Todas possuem exatamente 1 alternativa correta.'))
        
        self.stdout.write(self.style.SUCCESS('Banco de questões populado com sucesso!'))
