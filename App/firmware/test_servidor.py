import json
import threading
import time
import unittest
import urllib.error
import urllib.request

from animacao import Reprodutor
from display import Display
from servidor import criar_servidor
from test_display import CONFIG, SaidaFalsa

TOKEN = "segredo-de-teste"
A = [1, 0, 0, 0, 0, 0]
B = [0, 1, 0, 0, 0, 0]
ZERO = [0] * 6


class TestServidor(unittest.TestCase):
    def setUp(self):
        self.saida = SaidaFalsa()
        display = Display(CONFIG, self.saida)
        self.reprodutor = Reprodutor(display, frame_ms_min=1, limite_total_ms=2000)
        self.servidor = criar_servidor(display, TOKEN, 0, host="127.0.0.1", reprodutor=self.reprodutor)
        self.addCleanup(self.reprodutor.cancelar)
        threading.Thread(target=self.servidor.serve_forever, daemon=True).start()
        self.addCleanup(self.servidor.server_close)
        self.addCleanup(self.servidor.shutdown)
        self.base = f"http://127.0.0.1:{self.servidor.server_address[1]}"

    def chamar(self, metodo, caminho, corpo=None, token=TOKEN, bruto=None):
        dados = bruto if bruto is not None else (json.dumps(corpo).encode() if corpo is not None else None)
        req = urllib.request.Request(self.base + caminho, data=dados, method=metodo)
        if token is not None:
            req.add_header("Authorization", f"Bearer {token}")
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                texto = resp.read()
                return resp.status, json.loads(texto) if texto else None
        except urllib.error.HTTPError as erro:
            return erro.code, json.loads(erro.read())

    def test_dimensions(self):
        self.assertEqual(self.chamar("GET", "/dimensions"), (200, {"rows": 2, "columns": 3}))

    def test_frame_aplicado(self):
        status, corpo = self.chamar("POST", "/frame", {"rows": 2, "columns": 3, "data": [1, 0, 0, 0, 0, 1]})
        self.assertEqual((status, corpo), (204, None))
        self.assertEqual(len(self.saida.aplicados), 1)

    def test_sem_token_ou_token_errado(self):
        for token in (None, "errado"):
            for metodo, caminho in (("GET", "/dimensions"), ("POST", "/frame")):
                status, corpo = self.chamar(metodo, caminho, {"rows": 2, "columns": 3, "data": [0] * 6}, token=token)
                self.assertEqual(status, 401)
                self.assertEqual(corpo["error"]["code"], "unauthorized")
        self.assertEqual(self.saida.aplicados, [])

    def test_dimensoes_divergentes(self):
        status, corpo = self.chamar("POST", "/frame", {"rows": 1, "columns": 5, "data": [0] * 5})
        self.assertEqual(status, 422)
        self.assertEqual(corpo["error"]["code"], "dimensions_mismatch")

    def test_quadro_invalido(self):
        status, corpo = self.chamar("POST", "/frame", {"rows": 2, "columns": 3, "data": [0, 2, 0, 0, 0, 0]})
        self.assertEqual(status, 422)
        self.assertEqual(corpo["error"]["code"], "invalid_frame")

    def test_json_malformado(self):
        status, corpo = self.chamar("POST", "/frame", bruto=b"{nao json")
        self.assertEqual(status, 400)
        self.assertEqual(corpo["error"]["code"], "invalid_json")

    def test_rota_inexistente(self):
        self.assertEqual(self.chamar("GET", "/outra")[0], 404)

    def animacao(self, frames=(A, B), frame_ms=10, repeat=1):
        return {"rows": 2, "columns": 3, "frame_ms": frame_ms, "repeat": repeat, "frames": [list(f) for f in frames]}

    def esperar_quadros(self, n, timeout=3):
        limite = time.monotonic() + timeout
        while len(self.saida.aplicados) < n and time.monotonic() < limite:
            time.sleep(0.002)
        self.assertGreaterEqual(len(self.saida.aplicados), n)

    def ativos(self):
        return [[1 if ligado else 0 for _, ligado in e] for e in self.saida.aplicados]

    def test_animacao_valida_retorna_204_e_toca(self):
        status, corpo = self.chamar("POST", "/animation", self.animacao())
        self.assertEqual((status, corpo), (204, None))
        self.reprodutor._thread.join(3)
        self.assertEqual(self.ativos(), [A, B, ZERO])

    def test_animacao_invalida_retorna_422_com_codigo(self):
        status, corpo = self.chamar("POST", "/animation", self.animacao(frame_ms=0))
        self.assertEqual(status, 422)
        self.assertEqual(corpo["error"]["code"], "invalid_animation")
        status, corpo = self.chamar("POST", "/animation", {**self.animacao(), "rows": 1})
        self.assertEqual((status, corpo["error"]["code"]), (422, "dimensions_mismatch"))
        self.assertEqual(self.saida.aplicados, [])

    def test_animacao_sem_token_retorna_401(self):
        status, corpo = self.chamar("POST", "/animation", self.animacao(), token=None)
        self.assertEqual((status, corpo["error"]["code"]), (401, "unauthorized"))
        self.assertEqual(self.saida.aplicados, [])

    def test_animacao_json_malformado_retorna_400(self):
        status, corpo = self.chamar("POST", "/animation", bruto=b"{nao json")
        self.assertEqual((status, corpo["error"]["code"]), (400, "invalid_json"))

    def test_frame_valido_cancela_animacao_em_curso(self):
        self.chamar("POST", "/animation", self.animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        thread = self.reprodutor._thread
        status, _ = self.chamar("POST", "/frame", {"rows": 2, "columns": 3, "data": B})
        self.assertEqual(status, 204)
        self.assertFalse(thread.is_alive())
        n = len(self.saida.aplicados)
        self.assertEqual(self.ativos()[-1], B)
        time.sleep(0.1)
        self.assertEqual(len(self.saida.aplicados), n)

    def test_frame_invalido_nao_cancela_animacao(self):
        self.chamar("POST", "/animation", self.animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        thread = self.reprodutor._thread
        status, _ = self.chamar("POST", "/frame", {"rows": 2, "columns": 3, "data": [0, 2, 0, 0, 0, 0]})
        self.assertEqual(status, 422)
        self.assertTrue(thread.is_alive())
        n = len(self.saida.aplicados)
        self.esperar_quadros(n + 1)

    def test_nova_animacao_substitui_a_anterior(self):
        self.chamar("POST", "/animation", self.animacao(frames=[A], frame_ms=20, repeat=None))
        self.esperar_quadros(1)
        primeira = self.reprodutor._thread
        status, _ = self.chamar("POST", "/animation", self.animacao(frames=[B], frame_ms=10, repeat=1))
        self.assertEqual(status, 204)
        self.assertFalse(primeira.is_alive())
        self.reprodutor._thread.join(3)
        self.assertEqual(self.ativos()[-2:], [B, ZERO])


if __name__ == "__main__":
    unittest.main()
