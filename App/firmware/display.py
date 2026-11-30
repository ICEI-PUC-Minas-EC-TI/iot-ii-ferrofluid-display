"""Display físico: dimensões, mapeamento pixel → PCA9685/canal e aplicação do quadro (ADR 0007)."""

import json
import logging
import threading

CODIGO_DIMENSOES = "dimensions_mismatch"
CODIGO_QUADRO = "invalid_frame"
CANAIS_POR_MODULO = 16

log = logging.getLogger("display")


class ErroQuadro(Exception):
    def __init__(self, codigo, mensagem):
        super().__init__(mensagem)
        self.codigo = codigo
        self.mensagem = mensagem


class ErroConfig(Exception):
    pass


def carregar_config(caminho):
    with open(caminho, encoding="utf-8") as f:
        cfg = json.load(f)
    try:
        linhas, colunas = int(cfg["rows"]), int(cfg["columns"])
        pixels = [(int(str(endereco), 16), int(canal)) for endereco, canal in cfg["pixels"]]
    except (KeyError, TypeError, ValueError) as erro:
        raise ErroConfig(f"config inválida em {caminho}: {erro}") from erro
    if linhas < 1 or colunas < 1:
        raise ErroConfig("rows e columns devem ser positivos")
    if len(pixels) != linhas * colunas:
        raise ErroConfig(f"pixels deve ter {linhas * colunas} itens (rows × columns), tem {len(pixels)}")
    for i, (_, canal) in enumerate(pixels):
        if not 0 <= canal < CANAIS_POR_MODULO:
            raise ErroConfig(f"pixels[{i}]: canal {canal} fora de 0–{CANAIS_POR_MODULO - 1}")
    if len(set(pixels)) != len(pixels):
        raise ErroConfig("pixels tem módulo/canal repetido")
    return {
        "rows": linhas,
        "columns": colunas,
        "pixels": pixels,
        "porta": int(cfg.get("porta", 8000)),
        "frequencia_pwm_hz": int(cfg.get("frequencia_pwm_hz", 1000)),
    }


class SaidaPCA9685:
    """Escreve nos módulos PCA9685 reais. Cada módulo começa com todas as saídas desligadas."""

    def __init__(self, enderecos, frequencia_hz):
        from pca9685 import PCA9685  # só no Pi: depende de smbus2 e do /dev/i2c-1

        self.modulos = {}
        try:
            for endereco in sorted(enderecos):
                self.modulos[endereco] = PCA9685(endereco=endereco, frequencia_hz=frequencia_hz)
        except Exception:
            self.fechar()
            raise

    def aplicar(self, estados):
        for (endereco, canal), ligado in estados:
            self.modulos[endereco].definir_intensidade(canal, 1.0 if ligado else 0.0)

    def fechar(self):
        for modulo in self.modulos.values():
            modulo.fechar()


class SaidaSimulada:
    """Modo --simular: não toca no I2C, só registra o quadro no log."""

    def __init__(self, colunas):
        self.colunas = colunas

    def aplicar(self, estados):
        valores = ["#" if ligado else "." for _, ligado in estados]
        linhas = ["".join(valores[i:i + self.colunas]) for i in range(0, len(valores), self.colunas)]
        log.info("quadro aplicado (simulação):\n%s", "\n".join(linhas))

    def fechar(self):
        pass


class Display:
    def __init__(self, config, saida):
        self.linhas = config["rows"]
        self.colunas = config["columns"]
        self.pixels = config["pixels"]
        self.saida = saida
        self._lock = threading.Lock()

    def dimensoes(self):
        return {"rows": self.linhas, "columns": self.colunas}

    def validar(self, quadro):
        if not isinstance(quadro, dict):
            raise ErroQuadro(CODIGO_QUADRO, "o quadro deve ser um objeto JSON")
        linhas, colunas, dados = quadro.get("rows"), quadro.get("columns"), quadro.get("data")
        if not _inteiro(linhas) or not _inteiro(colunas) or not isinstance(dados, list):
            raise ErroQuadro(CODIGO_QUADRO, "o quadro precisa de rows, columns (inteiros) e data (lista)")
        if linhas != self.linhas or colunas != self.colunas:
            raise ErroQuadro(
                CODIGO_DIMENSOES,
                f"o display tem {self.linhas} linhas e {self.colunas} colunas, o quadro tem {linhas} e {colunas}",
            )
        if len(dados) != linhas * colunas:
            raise ErroQuadro(CODIGO_QUADRO, f"data deve ter {linhas * colunas} itens, tem {len(dados)}")
        for i, valor in enumerate(dados):
            if not _inteiro(valor) or valor not in (0, 1):
                raise ErroQuadro(CODIGO_QUADRO, f"data[{i}] deve ser 0 ou 1")

    def aplicar(self, quadro):
        """Valida e aplica. Só retorna depois de escrever na saída."""
        self.validar(quadro)
        estados = list(zip(self.pixels, (v == 1 for v in quadro["data"])))
        with self._lock:
            self.saida.aplicar(estados)

    def fechar(self):
        with self._lock:
            self.saida.fechar()


def _inteiro(valor):
    return isinstance(valor, int) and not isinstance(valor, bool)
