"""Controle interativo da linha 1×5 de eletroímãs (protótipo da rota I2C).

Uso: python3 matriz_interativa.py
"""

from pca9685 import PCA9685

# Bobina N (1..5) -> canal do PCA9685
CANAL_DA_BOBINA = [0, 1, 2, 3, 4]
FREQUENCIA_PWM_HZ = 1000

AJUDA = """Comandos:
  10110     padrão liga/desliga, um dígito por bobina (1 a 5)
  3 50      bobina 3 em 50% de intensidade (0 a 100)
  off       desliga todas
  ?         mostra esta ajuda
  q         sai (desliga todas)"""


def mostrar(estado):
    celulas = " ".join(f"[{round(v * 100):>3}%]" for v in estado)
    print(f"  {celulas}")


def interpretar(linha, n):
    """Devolve a lista de intensidades nova (ou None para sair). Lança ValueError se inválido."""
    partes = linha.split()
    if len(partes) == 1 and len(partes[0]) == n and set(partes[0]) <= {"0", "1"}:
        return [float(c) for c in partes[0]]
    if len(partes) == 2:
        bobina, pct = int(partes[0]), float(partes[1])
        if not 1 <= bobina <= n:
            raise ValueError(f"bobina deve ser de 1 a {n}")
        if not 0 <= pct <= 100:
            raise ValueError("intensidade deve ser de 0 a 100")
        return bobina, pct / 100
    raise ValueError("comando não reconhecido (digite ? para ajuda)")


def main():
    n = len(CANAL_DA_BOBINA)
    estado = [0.0] * n
    with PCA9685(frequencia_hz=FREQUENCIA_PWM_HZ) as pca:
        print(AJUDA)
        mostrar(estado)
        while True:
            try:
                linha = input("> ").strip().lower()
            except (EOFError, KeyboardInterrupt):
                print()
                break
            if linha in ("q", "sair"):
                break
            if linha in ("?", "ajuda", ""):
                print(AJUDA)
                continue
            if linha == "off":
                pca.desligar_tudo()
                estado = [0.0] * n
                mostrar(estado)
                continue
            try:
                resultado = interpretar(linha, n)
            except ValueError as erro:
                print(f"  erro: {erro}")
                continue
            if isinstance(resultado, tuple):
                bobina, intensidade = resultado
                estado[bobina - 1] = intensidade
            else:
                estado = resultado
            for canal, intensidade in zip(CANAL_DA_BOBINA, estado):
                pca.definir_intensidade(canal, intensidade)
            mostrar(estado)
    print("Todas as bobinas desligadas.")


if __name__ == "__main__":
    main()
