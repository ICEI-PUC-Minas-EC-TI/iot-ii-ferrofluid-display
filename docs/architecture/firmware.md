# Firmware (C/C++)

**Estado:** nada implementado. Duas decisões em aberto determinam a forma do firmware.

## Decisões que o condicionam

- **Driver dos eletroímãs** — rota SPI (TPIC6B595, exige BCM por software) vs. rota I2C
  (PCA9685 + ULN2803, PWM em hardware). [ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md).
- **Plataforma de controle** — Raspberry Pi 5 vs. Teensy 4.0, via gate de jitter.
  [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md).

## Onde o código mora

`App/firmware/`.

## Protótipo da rota I2C

Script em Python (`smbus2`) que testa a rota I2C do ADR 0001 no Raspberry Pi 5, com uma linha 1×5
de eletroímãs na protoboard. É teste de bancada, não o firmware final.

- `pca9685.py` — driver mínimo do PCA9685 (registradores direto, PWM a 1 kHz).
- `matriz_interativa.py` — modo interativo: padrão `10110`, intensidade `3 50`, `off`, `q`. Ao sair, desliga
  todas as bobinas.

Para rodar no Pi:

```bash
scp -r App/firmware <usuario>@<host>.local:~/  # do computador
sudo apt install -y python3-smbus2             # no Pi
cd ~/firmware && python3 matriz_interativa.py
```

## A definir

- Toolchain e build.
- Estrutura de módulos (acionamento, sensores de corrente/temperatura, comunicação).
- Protocolo com o backend.
- Estratégia de atualização (o glossário cita OTA como `git pull` + restart de serviço `systemd`,
  o que pressupõe a rota Raspberry Pi).
