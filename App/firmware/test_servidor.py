import json
import threading
import unittest
import urllib.error
import urllib.request

from display import Display
from servidor import criar_servidor
from test_display import CONFIG, SaidaFalsa

TOKEN = "segredo-de-teste"


class TestServidor(unittest.TestCase):
    def setUp(self):
        self.saida = SaidaFalsa()
        self.servidor = criar_servidor(Display(CONFIG, self.saida), TOKEN, 0, host="127.0.0.1")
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


if __name__ == "__main__":
    unittest.main()
