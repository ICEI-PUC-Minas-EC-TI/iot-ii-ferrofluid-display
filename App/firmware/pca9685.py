"""Driver mínimo do PCA9685 via I2C (smbus2).

Protótipo da rota I2C do ADR 0001 (PCA9685 + ULN2803). Escreve direto nos
registradores, os mesmos testados manualmente com `i2cset`.
"""

import time

from smbus2 import SMBus

# Registradores (datasheet do PCA9685)
MODE1 = 0x00
MODE2 = 0x01
LED0_ON_L = 0x06
ALL_LED_ON_L = 0xFA
PRESCALE = 0xFE

# Bits
MODE1_SLEEP = 0x10
MODE1_AI = 0x20  # auto-incremento: permite escrever os 4 bytes de um canal de uma vez
MODE2_OUTDRV = 0x04  # saída totem-pole
BIT_FULL = 0x1000  # bit 12 de ON/OFF: "sempre ligado" / "sempre desligado"

OSCILADOR_HZ = 25_000_000
CANAIS = 16
PASSOS = 4096


class PCA9685:
    def __init__(self, barramento=1, endereco=0x40, frequencia_hz=1000):
        self.endereco = endereco
        self.bus = SMBus(barramento)
        self.desligar_tudo()
        self._configurar(frequencia_hz)

    def _configurar(self, frequencia_hz):
        prescale = round(OSCILADOR_HZ / (PASSOS * frequencia_hz)) - 1
        prescale = max(3, min(255, prescale))
        # O prescale só pode ser escrito com o chip em sleep.
        self.bus.write_byte_data(self.endereco, MODE1, MODE1_SLEEP)
        self.bus.write_byte_data(self.endereco, PRESCALE, prescale)
        self.bus.write_byte_data(self.endereco, MODE2, MODE2_OUTDRV)
        self.bus.write_byte_data(self.endereco, MODE1, MODE1_AI)
        time.sleep(0.001)  # oscilador precisa de 500 µs para estabilizar

    def _escrever(self, registrador, on, off):
        dados = [on & 0xFF, on >> 8, off & 0xFF, off >> 8]
        self.bus.write_i2c_block_data(self.endereco, registrador, dados)

    def definir_intensidade(self, canal, intensidade):
        """Intensidade de 0.0 (desligado) a 1.0 (ligado direto)."""
        if not 0 <= canal < CANAIS:
            raise ValueError(f"canal {canal} fora de 0–{CANAIS - 1}")
        registrador = LED0_ON_L + 4 * canal
        if intensidade <= 0:
            self._escrever(registrador, 0, BIT_FULL)
        elif intensidade >= 1:
            self._escrever(registrador, BIT_FULL, 0)
        else:
            self._escrever(registrador, 0, round(intensidade * PASSOS))

    def desligar_tudo(self):
        self._escrever(ALL_LED_ON_L, 0, BIT_FULL)

    def fechar(self):
        try:
            self.desligar_tudo()
        finally:
            self.bus.close()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.fechar()
