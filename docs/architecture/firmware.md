# Firmware (C/C++)

**Estado:** nada implementado. Duas decisões em aberto determinam a forma do firmware.

## Decisões que o condicionam

- **Driver dos eletroímãs** — rota SPI (TPIC6B595, exige BCM por software) vs. rota I2C
  (PCA9685 + ULN2803, PWM em hardware). [ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md).
- **Plataforma de controle** — Raspberry Pi 5 vs. Teensy 4.0, via gate de jitter.
  [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md).

## A definir

- Onde o código mora no monorepo.
- Toolchain e build.
- Estrutura de módulos (acionamento, sensores de corrente/temperatura, comunicação).
- Protocolo com o backend.
- Estratégia de atualização (o glossário cita OTA como `git pull` + restart de serviço `systemd`,
  o que pressupõe a rota Raspberry Pi).
