import time
import unittest

from animacao import CODIGO_ANIMACAO, LIMITE_TOTAL_MS, Reprodutor, validar_animacao
from display import CODIGO_DIMENSOES, CODIGO_QUADRO, Display, ErroQuadro
from test_display import CONFIG, SaidaFalsa

A = [1, 0, 0, 0, 0, 0]
B = [0, 1, 0, 0, 0, 0]
ZERO = [0] * 6
FRAME_MS_MIN = 1
LIMITE_MS = 200


def animacao(frames=(A, B), frame_ms=10, repeat=1, rows=2, columns=3):
    return {"rows": rows, "columns": columns, "frame_ms": frame_ms, "repeat": repeat, "frames": [list(f) for f in frames]}


def dados(estados):
    return [1 if ligado else 0 for _, ligado in estados]


class SaidaQueFalhaNaSegunda(SaidaFalsa):
    def __init__(self):
        super().__init__()
        self.chamadas = 0

    def aplicar(self, estados):
        self.chamadas += 1
        if self.chamadas == 2:
            raise RuntimeError("falha simulada")
        super().aplicar(estados)


class TestValidar(unittest.TestCase):
    def setUp(self):
        self.display = Display(CONFIG, SaidaFalsa())

    def validar(self, a):
        validar_animacao(a, self.display, frame_ms_min=FRAME_MS_MIN, limite_total_ms=LIMITE_MS)

    def assertCodigo(self, a, codigo):
        with self.assertRaises(ErroQuadro) as ctx:
            self.validar(a)
        self.assertEqual(ctx.exception.codigo, codigo)

    def test_constante_de_limite(self):
        self.assertEqual(LIMITE_TOTAL_MS, 30000)

    def test_validar_aceita_repeat_nulo_e_inteiro(self):
        self.validar(animacao(repeat=None))
        self.validar(animacao(repeat=1))
        self.validar(animacao(repeat=5))

    def test_validar_recusa(self):
        self.assertCodigo(animacao(rows=3, columns=3), CODIGO_DIMENSOES)
        self.assertCodigo(animacao(frames=[]), CODIGO_ANIMACAO)
        self.assertCodigo(animacao(frame_ms=0), CODIGO_ANIMACAO)
        self.assertCodigo(animacao(frame_ms=LIMITE_MS + 1), CODIGO_ANIMACAO)
        for ruim in (0, -1, True, 1.0, "2"):
            self.assertCodigo(animacao(repeat=ruim), CODIGO_ANIMACAO)
        for ruim in (True, 1.0, "10", None):
            self.assertCodigo(animacao(frame_ms=ruim), CODIGO_ANIMACAO)
        self.assertCodigo(animacao(frames=[A, [0, 1, 0, 2, 0, 0]]), CODIGO_QUADRO)
        self.assertCodigo(animacao(frames=[A, [0, 1]]), CODIGO_QUADRO)
        self.assertCodigo({**animacao(), "frames": "x"}, CODIGO_ANIMACAO)
        # uma volta acima do limite: 3 × 100 > 200
        self.assertCodigo(animacao(frames=[A, B, A], frame_ms=100, repeat=1), CODIGO_ANIMACAO)
        self.assertCodigo(animacao(frames=[A, B, A], frame_ms=100, repeat=None), CODIGO_ANIMACAO)
        # repeat finito com total acima do limite: 2 × 30 × 4 > 200
        self.assertCodigo(animacao(frame_ms=30, repeat=4), CODIGO_ANIMACAO)
        self.assertCodigo(animacao(repeat=10 ** 9), CODIGO_ANIMACAO)
        self.assertCodigo([], CODIGO_ANIMACAO)


class TestReprodutor(unittest.TestCase):
    def setUp(self):
        self.saida = SaidaFalsa()
        self.reprodutor = Reprodutor(Display(CONFIG, self.saida), frame_ms_min=FRAME_MS_MIN, limite_total_ms=LIMITE_MS)
        self.addCleanup(self.reprodutor.cancelar)

    def esperar_fim(self, timeout=3):
        t = self.reprodutor._thread
        t.join(timeout)
        self.assertFalse(t.is_alive())

    def esperar_quadros(self, n, timeout=3):
        limite = time.monotonic() + timeout
        while len(self.saida.aplicados) < n and time.monotonic() < limite:
            time.sleep(0.002)
        self.assertGreaterEqual(len(self.saida.aplicados), n)

    def test_toca_quadros_na_ordem_e_apaga_no_fim(self):
        self.reprodutor.iniciar(animacao(frame_ms=10, repeat=1))
        self.esperar_fim()
        self.assertEqual([dados(e) for e in self.saida.aplicados], [A, B, ZERO])

    def test_repeat_nulo_corta_no_limite_e_apaga(self):
        inicio = time.monotonic()
        self.reprodutor.iniciar(animacao(frame_ms=10, repeat=None))
        self.esperar_fim()
        duracao = (time.monotonic() - inicio) * 1000
        self.assertGreaterEqual(duracao, LIMITE_MS * 0.9)
        self.assertLess(duracao, LIMITE_MS + 400)
        self.assertEqual(dados(self.saida.aplicados[-1]), ZERO)
        self.assertGreater(len(self.saida.aplicados), 3)

    def test_corte_no_meio_de_um_quadro(self):
        inicio = time.monotonic()
        self.reprodutor.iniciar(animacao(frames=[A], frame_ms=150, repeat=None))
        self.esperar_fim()
        duracao = (time.monotonic() - inicio) * 1000
        self.assertLess(duracao, LIMITE_MS + 400)
        self.assertEqual([dados(e) for e in self.saida.aplicados], [A, A, ZERO])

    def test_finita_com_total_igual_ao_limite_toca_todos_os_quadros(self):
        self.reprodutor.iniciar(animacao(frame_ms=5, repeat=20))  # 2 × 5 × 20 = 200 ms = limite
        self.esperar_fim()
        tocados = [dados(e) for e in self.saida.aplicados]
        self.assertEqual(tocados[-1], ZERO)
        self.assertEqual(len(tocados), 41)

    def test_cancelar_para_sem_apagar(self):
        self.reprodutor.iniciar(animacao(frame_ms=20, repeat=None))
        self.esperar_quadros(2)
        thread = self.reprodutor._thread
        self.reprodutor.cancelar()
        self.assertFalse(thread.is_alive())
        n = len(self.saida.aplicados)
        self.assertIn(dados(self.saida.aplicados[-1]), (A, B))
        time.sleep(0.1)
        self.assertEqual(len(self.saida.aplicados), n)

    def test_cancelar_sem_animacao_e_idempotente(self):
        self.reprodutor.cancelar()
        self.reprodutor.cancelar()
        self.assertEqual(self.saida.aplicados, [])

    def test_nova_animacao_cancela_a_anterior(self):
        self.reprodutor.iniciar(animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        primeira = self.reprodutor._thread
        self.reprodutor.iniciar(animacao(frames=[B], frame_ms=10, repeat=1))
        self.assertFalse(primeira.is_alive())
        self.esperar_fim()
        ultimos = [dados(e) for e in self.saida.aplicados[-2:]]
        self.assertEqual(ultimos, [B, ZERO])
        # a primeira não apagou ao ser cancelada: nenhum zero antes do B final
        self.assertNotIn(ZERO, [dados(e) for e in self.saida.aplicados[:-1]])

    def test_iniciar_invalida_nao_cancela_a_anterior(self):
        self.reprodutor.iniciar(animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        with self.assertRaises(ErroQuadro):
            self.reprodutor.iniciar(animacao(repeat=0))
        self.assertTrue(self.reprodutor._thread.is_alive())

    def test_sem_repeat_apaga_a_animacao_anterior_ao_ser_substituida(self):
        self.reprodutor.iniciar(animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        sem_repeat = animacao(frames=[B], frame_ms=10)
        del sem_repeat["repeat"]
        self.reprodutor.iniciar(sem_repeat)
        self.esperar_fim()
        self.assertFalse(self.reprodutor._thread.is_alive())
        self.assertEqual(dados(self.saida.aplicados[-1]), ZERO)

    def test_repeat_ausente_equivale_a_nulo(self):
        sem_repeat = animacao(frame_ms=10)
        del sem_repeat["repeat"]
        inicio = time.monotonic()
        self.reprodutor.iniciar(sem_repeat)
        self.esperar_fim()
        duracao = (time.monotonic() - inicio) * 1000
        self.assertGreaterEqual(duracao, LIMITE_MS * 0.9)
        self.assertLess(duracao, LIMITE_MS + 400)
        self.assertEqual(dados(self.saida.aplicados[-1]), ZERO)
        self.assertGreater(len(self.saida.aplicados), 3)

    def test_excecao_ao_tocar_ainda_tenta_apagar(self):
        saida = SaidaQueFalhaNaSegunda()
        reprodutor = Reprodutor(Display(CONFIG, saida), frame_ms_min=FRAME_MS_MIN, limite_total_ms=LIMITE_MS)
        self.addCleanup(reprodutor.cancelar)
        with self.assertLogs("animacao", level="ERROR"):
            reprodutor.iniciar(animacao(frame_ms=10, repeat=1))
            reprodutor._thread.join(3)
        self.assertFalse(reprodutor._thread.is_alive())
        self.assertEqual(saida.chamadas, 3)  # A, B (falha), tentativa de apagar
        self.assertEqual(dados(saida.aplicados[-1]), ZERO)


if __name__ == "__main__":
    unittest.main()
