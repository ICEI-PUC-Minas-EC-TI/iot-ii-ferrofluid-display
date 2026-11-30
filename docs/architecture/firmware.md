# Firmware (C/C++)

**Estado:** protótipo da rota I2C funcionando numa linha 1×5 (ver abaixo); firmware final não implementado.

## Decisões que o condicionam

- **Driver dos eletroímãs:** rota I2C, PCA9685 + ULN2803, com PWM em hardware.
  [ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md).
- **Plataforma de controle:** Raspberry Pi 5. [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md).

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

## Decidido (a implementar): firmware final

[ADR 0007](../adr/0007-protocolo-backend-firmware.md): Python, serviço `systemd`, servidor HTTP da biblioteca
padrão na porta 8000 (`GET /dimensions`, `POST /frame`, token `Bearer`). Guarda as dimensões e o mapeamento
índice → módulo PCA9685/canal; liga com tudo desligado; tem modo `--simular` (sem I2C) para desenvolver sem
o Pi.

## A definir

- Toolchain e build.
- Estrutura de módulos (acionamento, sensores de corrente/temperatura, comunicação).
- Estratégia de atualização (o glossário cita OTA como `git pull` + restart de serviço `systemd`).
