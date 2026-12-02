"""Animação: validação e reprodução de uma sequência de quadros no display (ADR 0008)."""

import logging
import threading
import time

from display import CODIGO_DIMENSOES, ErroQuadro, _inteiro

LIMITE_TOTAL_MS = 30000
FRAME_MS_MIN = 200  # provisória: depende de medir o ferrofluido na bancada (ADR 0008)
CODIGO_ANIMACAO = "invalid_animation"

log = logging.getLogger("animacao")


def validar_animacao(animacao, display, frame_ms_min=FRAME_MS_MIN, limite_total_ms=LIMITE_TOTAL_MS):
    """Levanta ErroQuadro se a animação não puder ser tocada. Não toca na saída."""
    if not isinstance(animacao, dict):
        raise ErroQuadro(CODIGO_ANIMACAO, "a animação deve ser um objeto JSON")
    linhas, colunas = animacao.get("rows"), animacao.get("columns")
    frame_ms, repeat, quadros = animacao.get("frame_ms"), animacao.get("repeat"), animacao.get("frames")
    if not _inteiro(linhas) or not _inteiro(colunas):
        raise ErroQuadro(CODIGO_ANIMACAO, "a animação precisa de rows e columns (inteiros)")
    dim = display.dimensoes()
    if linhas != dim["rows"] or colunas != dim["columns"]:
        raise ErroQuadro(
            CODIGO_DIMENSOES,
            f"o display tem {dim['rows']} linhas e {dim['columns']} colunas, a animação tem {linhas} e {colunas}",
        )
    if not isinstance(quadros, list) or not quadros:
        raise ErroQuadro(CODIGO_ANIMACAO, "frames deve ser uma lista com ao menos 1 quadro")
    if not _inteiro(frame_ms) or not frame_ms_min <= frame_ms <= limite_total_ms:
        raise ErroQuadro(CODIGO_ANIMACAO, f"frame_ms deve ser um inteiro entre {frame_ms_min} e {limite_total_ms}")
    if repeat is not None and (not _inteiro(repeat) or repeat < 1):
        raise ErroQuadro(CODIGO_ANIMACAO, "repeat deve ser um inteiro maior ou igual a 1, ou null")
    volta_ms = len(quadros) * frame_ms
    if volta_ms > limite_total_ms:
        raise ErroQuadro(CODIGO_ANIMACAO, f"uma volta dura {volta_ms} ms, o limite é {limite_total_ms} ms")
    if repeat is not None and volta_ms * repeat > limite_total_ms:
        raise ErroQuadro(CODIGO_ANIMACAO, f"a animação dura mais que o limite de {limite_total_ms} ms")
    for dados in quadros:
        display.validar({"rows": linhas, "columns": colunas, "data": dados})


class Reprodutor:
    """Toca uma animação por vez numa thread. Ao terminar (ou ao ser cortada no limite) apaga tudo;
    ao ser cancelada, não apaga."""

    def __init__(self, display, frame_ms_min=FRAME_MS_MIN, limite_total_ms=LIMITE_TOTAL_MS):
        self.display = display
        self.frame_ms_min = frame_ms_min
        self.limite_total_ms = limite_total_ms
        self._lock = threading.Lock()
        self._thread = None
        self._parar = threading.Event()

    def iniciar(self, animacao):
        validar_animacao(animacao, self.display, self.frame_ms_min, self.limite_total_ms)
        with self._lock:
            self._cancelar()
            parar = self._parar = threading.Event()
            self._thread = threading.Thread(target=self._tocar, args=(animacao, parar), daemon=True)
            self._thread.start()

    def cancelar(self):
        with self._lock:
            self._cancelar()

    def _cancelar(self):
        self._parar.set()
        if self._thread is not None:
            self._thread.join()
            self._thread = None

    def _tocar(self, animacao, parar):
        linhas, colunas = animacao["rows"], animacao["columns"]
        try:
            quadros, frame_s = animacao["frames"], animacao["frame_ms"] / 1000
            repeat = animacao.get("repeat")  # ausente = null = até o limite
            total_s = self.limite_total_ms / 1000 if repeat is None else len(quadros) * frame_s * repeat
            inicio = time.monotonic()
            fim = inicio + total_s
            concluiu = self._voltas(quadros, linhas, colunas, frame_s, repeat, inicio, fim, parar)
        except Exception:
            log.exception("falha ao tocar a animação")
            concluiu = True
        if concluiu:
            try:
                self.display.aplicar({"rows": linhas, "columns": colunas, "data": [0] * (linhas * colunas)})
            except Exception:
                log.exception("falha ao apagar o display ao fim da animação")

    def _voltas(self, quadros, linhas, colunas, frame_s, repeat, inicio, fim, parar):
        """Devolve False se foi cancelada; True se terminou ou foi cortada no limite.

        Os prazos são absolutos (inicio + k × frame_s): o atraso de um quadro não se acumula."""
        volta = 0
        k = 0
        while repeat is None or volta < repeat:
            for dados in quadros:
                if parar.is_set():
                    return False
                if inicio + k * frame_s >= fim:
                    return True
                self.display.aplicar({"rows": linhas, "columns": colunas, "data": dados})
                k += 1
                espera = min(inicio + k * frame_s, fim) - time.monotonic()
                if parar.wait(max(espera, 0)):
                    return False
            volta += 1
        return True
