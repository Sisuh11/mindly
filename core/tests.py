from django.test import TestCase
from core.gamificacao import calcular_nivel, obter_emblema_atual

class MotorGamificacaoTest(TestCase):
    
    def test_calcular_nivel_bordas(self):
        # xp_total = 0 -> nivel=1, xp_no_nivel=0, xp_para_proximo=100
        info = calcular_nivel(0)
        self.assertEqual(info.nivel, 1)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 100)
        
        # xp_total = 99 -> nivel=1, xp_no_nivel=99, xp_para_proximo=1
        info = calcular_nivel(99)
        self.assertEqual(info.nivel, 1)
        self.assertEqual(info.xp_no_nivel_atual, 99)
        self.assertEqual(info.xp_para_proximo_nivel, 1)
        
        # xp_total = 100 -> nivel=2, xp_no_nivel=0, xp_para_proximo=300
        info = calcular_nivel(100)
        self.assertEqual(info.nivel, 2)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 300)
        
        # xp_total = 400 -> nivel=3, xp_no_nivel=0, xp_para_proximo=500
        info = calcular_nivel(400)
        self.assertEqual(info.nivel, 3)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 500)
        
        # xp_total = 10_199 -> nivel=9, xp_no_nivel=1_999, xp_para_proximo=1
        info = calcular_nivel(10199)
        self.assertEqual(info.nivel, 9)
        self.assertEqual(info.xp_no_nivel_atual, 1999)
        self.assertEqual(info.xp_para_proximo_nivel, 1)
        
        # xp_total = 10_200 -> nivel=10, xp_no_nivel=0, xp_para_proximo=3_000
        info = calcular_nivel(10200)
        self.assertEqual(info.nivel, 10)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 3000)
        
        # Fronteira 20 -> 21
        info = calcular_nivel(43199)
        self.assertEqual(info.nivel, 20)
        self.assertEqual(info.xp_no_nivel_atual, 2999)
        self.assertEqual(info.xp_para_proximo_nivel, 1)
        
        info = calcular_nivel(43200)
        self.assertEqual(info.nivel, 21)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 3200)
        
        # Fronteira 21 -> 22
        info = calcular_nivel(46399)
        self.assertEqual(info.nivel, 21)
        self.assertEqual(info.xp_no_nivel_atual, 3199)
        self.assertEqual(info.xp_para_proximo_nivel, 1)
        
        info = calcular_nivel(46400)
        self.assertEqual(info.nivel, 22)
        self.assertEqual(info.xp_no_nivel_atual, 0)
        self.assertEqual(info.xp_para_proximo_nivel, 3200)
        
        # xp_total = XP_EXATO_NIVEL_100
        xp_nivel_100 = 390200
        info = calcular_nivel(xp_nivel_100)
        self.assertEqual(info.nivel, 100)
        self.assertEqual(info.xp_para_proximo_nivel, 0)
        
        info = calcular_nivel(xp_nivel_100 + 9999)
        self.assertEqual(info.nivel, 100)
        self.assertEqual(info.xp_para_proximo_nivel, 0)

    def test_obter_emblema_atual_bordas(self):
        self.assertIsNone(obter_emblema_atual(0))
        self.assertIsNone(obter_emblema_atual(9))
        
        emblema_10 = obter_emblema_atual(10)
        self.assertIsNotNone(emblema_10)
        self.assertEqual(emblema_10.nivel_minimo, 10)
        self.assertEqual(emblema_10.nome, 'Colecionador de XP')
        self.assertEqual(emblema_10.cor, '#708090')
        
        emblema_15 = obter_emblema_atual(15)
        self.assertEqual(emblema_15.nivel_minimo, 10)
        
        emblema_20 = obter_emblema_atual(20)
        self.assertEqual(emblema_20.nivel_minimo, 20)
        self.assertEqual(emblema_20.nome, 'Mente Curiosa')
        self.assertEqual(emblema_20.cor, '#32CD32')
        
        emblema_99 = obter_emblema_atual(99)
        self.assertEqual(emblema_99.nivel_minimo, 90)
        self.assertEqual(emblema_99.nome, 'Lenda da Aprovação')
        self.assertEqual(emblema_99.cor, '#00FFFF')
        
        emblema_100 = obter_emblema_atual(100)
        self.assertEqual(emblema_100.nivel_minimo, 100)
        self.assertEqual(emblema_100.nome, 'Campeão do Sisu')
        self.assertEqual(emblema_100.cor, '#FFD700')
