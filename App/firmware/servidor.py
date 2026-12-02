"""Servidor HTTP do display (ADR 0007): o backend chama GET /dimensions e POST /frame.

Uso: DISPLAY_TOKEN=... python3 servidor.py [--config config.json] [--simular]
"""

import argparse
import hmac
import json
import logging
import os
import signal
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from animacao import Reprodutor
from display import Display, ErroConfig, ErroQuadro, SaidaPCA9685, SaidaSimulada, carregar_config

LIMITE_CORPO = 1 << 20  # 1 MiB, o mesmo teto do backend

log = logging.getLogger("servidor")


def criar_servidor(display, token, porta, host="0.0.0.0", reprodutor=None):
    if reprodutor is None:
        reprodutor = Reprodutor(display)
    esperado = f"Bearer {token}".encode()

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, formato, *args):
            log.info("%s %s", self.address_string(), formato % args)

        def _responder(self, status, corpo=None):
            dados = b"" if corpo is None else json.dumps(corpo, ensure_ascii=False).encode()
            self.send_response(status)
            if corpo is not None:
                self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)

        def _erro(self, status, codigo, mensagem):
            self._responder(status, {"error": {"code": codigo, "message": mensagem}})

        def _autorizado(self):
            recebido = self.headers.get("Authorization", "").encode()
            if hmac.compare_digest(recebido, esperado):
                return True
            self.close_connection = True  # o corpo não foi lido; não reaproveitar a conexão
            self._erro(401, "unauthorized", "token ausente ou inválido")
            return False

        def do_GET(self):
            if self.path != "/dimensions":
                return self._erro(404, "not_found", "rota não encontrada")
            if self._autorizado():
                self._responder(200, display.dimensoes())

        def do_POST(self):
            rotas = {"/frame": self._frame, "/animation": self._animacao}
            tratar = rotas.get(self.path)
            if tratar is None:
                self.close_connection = True
                return self._erro(404, "not_found", "rota não encontrada")
            if not self._autorizado():
                return
            try:
                tamanho = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                tamanho = -1
            if tamanho < 0 or tamanho > LIMITE_CORPO:
                self.close_connection = True
                return self._erro(413, "payload_too_large", "corpo maior que 1 MiB ou sem Content-Length válido")
            try:
                corpo = json.loads(self.rfile.read(tamanho))
            except (json.JSONDecodeError, UnicodeDecodeError):
                return self._erro(400, "invalid_json", "corpo não é JSON válido")
            try:
                tratar(corpo)
            except ErroQuadro as erro:
                return self._erro(422, erro.codigo, erro.mensagem)
            except Exception:
                log.exception("falha ao escrever no display")
                return self._erro(500, "internal_error", "falha ao escrever no display")
            self._responder(204)

        def _frame(self, quadro):
            display.validar(quadro)  # um quadro inválido não interrompe a animação em curso
            reprodutor.cancelar()
            display.aplicar(quadro)

        def _animacao(self, animacao):
            reprodutor.iniciar(animacao)

    return ThreadingHTTPServer((host, porta), Handler)


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    pasta = os.path.dirname(os.path.abspath(__file__))
    parser = argparse.ArgumentParser(description="Servidor HTTP do display de ferrofluido")
    parser.add_argument("--config", default=os.path.join(pasta, "config.json"))
    parser.add_argument("--simular", action="store_true", help="não usa o I2C; só registra os quadros no log")
    args = parser.parse_args()

    token = os.environ.get("DISPLAY_TOKEN", "")
    if not token:
        sys.exit("DISPLAY_TOKEN não definido (o mesmo valor do .env do backend)")
    try:
        cfg = carregar_config(args.config)
    except (OSError, ErroConfig) as erro:
        sys.exit(str(erro))

    if args.simular:
        saida = SaidaSimulada(cfg["columns"])
    else:
        saida = SaidaPCA9685({endereco for endereco, _ in cfg["pixels"]}, cfg["frequencia_pwm_hz"])
    display = Display(cfg, saida)
    reprodutor = Reprodutor(display)
    servidor = criar_servidor(display, token, cfg["porta"], reprodutor=reprodutor)

    def encerrar(*_):
        threading.Thread(target=servidor.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, encerrar)
    signal.signal(signal.SIGINT, encerrar)
    modo = "simulação" if args.simular else "I2C"
    log.info("display %dx%d (%s) ouvindo na porta %d", cfg["rows"], cfg["columns"], modo, cfg["porta"])
    try:
        servidor.serve_forever()
    finally:
        servidor.server_close()
        reprodutor.cancelar()  # a thread da animação não pode escrever depois do fechar
        display.fechar()  # desliga todas as bobinas
        log.info("encerrado; bobinas desligadas")


if __name__ == "__main__":
    main()
