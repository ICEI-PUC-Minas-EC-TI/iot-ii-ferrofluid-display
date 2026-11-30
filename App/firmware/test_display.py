import json
import os
import tempfile
import unittest

from display import CODIGO_DIMENSOES, CODIGO_QUADRO, Display, ErroConfig, ErroQuadro, carregar_config

CONFIG = {"rows": 2, "columns": 3, "pixels": [(0x40, 0), (0x40, 1), (0x40, 2), (0x41, 5), (0x41, 4), (0x41, 3)]}
CONFIG_JSON = {**CONFIG, "pixels": [["0x40", 0], ["0x40", 1], ["0x40", 2], ["0x41", 5], ["0x41", 4], ["0x41", 3]]}


class SaidaFalsa:
    def __init__(self):
        self.aplicados = []
        self.fechada = False

    def aplicar(self, estados):
        self.aplicados.append(estados)

    def fechar(self):
        self.fechada = True


def quadro(data, rows=2, columns=3):
    return {"rows": rows, "columns": columns, "data": data}


class TestValidar(unittest.TestCase):
    def setUp(self):
        self.display = Display(CONFIG, SaidaFalsa())

    def assertCodigo(self, q, codigo):
        with self.assertRaises(ErroQuadro) as ctx:
            self.display.validar(q)
        self.assertEqual(ctx.exception.codigo, codigo)

    def test_valido(self):
        self.display.validar(quadro([0, 1, 0, 1, 1, 0]))

    def test_dimensoes_diferentes(self):
        self.assertCodigo(quadro([0] * 9, rows=3), CODIGO_DIMENSOES)
        self.assertCodigo(quadro([0] * 8, columns=4), CODIGO_DIMENSOES)

    def test_dimensao_vence_conteudo(self):
        self.assertCodigo(quadro([7], rows=9, columns=9), CODIGO_DIMENSOES)

    def test_tamanho_incoerente(self):
        self.assertCodigo(quadro([0, 1]), CODIGO_QUADRO)

    def test_valores_invalidos(self):
        for ruim in (2, -1, True, "1", 1.0, None):
            self.assertCodigo(quadro([0, 1, 0, 1, ruim, 0]), CODIGO_QUADRO)

    def test_formato_invalido(self):
        for ruim in ([], {"rows": 2}, {"rows": "2", "columns": 3, "data": []}, {"rows": 2, "columns": 3, "data": "x"}):
            self.assertCodigo(ruim, CODIGO_QUADRO)


class TestAplicar(unittest.TestCase):
    def test_mapeia_pixels_em_ordem(self):
        saida = SaidaFalsa()
        Display(CONFIG, saida).aplicar(quadro([1, 0, 0, 0, 0, 1]))
        self.assertEqual(saida.aplicados, [[
            ((0x40, 0), True), ((0x40, 1), False), ((0x40, 2), False),
            ((0x41, 5), False), ((0x41, 4), False), ((0x41, 3), True),
        ]])

    def test_quadro_invalido_nao_toca_na_saida(self):
        saida = SaidaFalsa()
        with self.assertRaises(ErroQuadro):
            Display(CONFIG, saida).aplicar(quadro([0, 1]))
        self.assertEqual(saida.aplicados, [])


class TestCarregarConfig(unittest.TestCase):
    def carregar(self, cfg):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(cfg, f)
        self.addCleanup(os.remove, f.name)
        return carregar_config(f.name)

    def test_valida(self):
        cfg = self.carregar(CONFIG_JSON)
        self.assertEqual(cfg["pixels"][3], (0x41, 5))
        self.assertEqual(cfg["porta"], 8000)

    def test_config_do_repositorio(self):
        cfg = carregar_config(os.path.join(os.path.dirname(__file__), "config.json"))
        self.assertEqual(len(cfg["pixels"]), cfg["rows"] * cfg["columns"])

    def test_erros(self):
        casos = [
            {**CONFIG_JSON, "pixels": CONFIG_JSON["pixels"][:5]},
            {**CONFIG_JSON, "pixels": CONFIG_JSON["pixels"][:5] + [["0x40", 16]]},
            {**CONFIG_JSON, "pixels": CONFIG_JSON["pixels"][:5] + [["0x40", 0]]},
            {**CONFIG_JSON, "pixels": CONFIG_JSON["pixels"][:5] + [["zz", 1]]},
            {"rows": 2, "columns": 3},
        ]
        for cfg in casos:
            with self.assertRaises(ErroConfig):
                self.carregar(cfg)


if __name__ == "__main__":
    unittest.main()
