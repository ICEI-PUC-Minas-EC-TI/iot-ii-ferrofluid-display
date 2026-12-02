# Firmware (Python)

**Estado:** servidor HTTP do display implementado ([ADR 0007](../adr/0007-protocolo-backend-firmware.md)),
configurado para a linha 1×5 da protoboard. Testado em modo simulação; falta validar no Pi com o backend.

## Decisões que o condicionam

- **Driver dos eletroímãs:** rota I2C, PCA9685 + ULN2803, com PWM em hardware.
  [ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md).
- **Plataforma de controle:** Raspberry Pi 5. [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md).
- **Protocolo com o backend:** HTTP, com o backend chamando o Pi. [ADR 0007](../adr/0007-protocolo-backend-firmware.md).

## O que existe (`App/firmware/`)

- `servidor.py` — servidor HTTP (biblioteca padrão) na porta da config (8000):
  - `GET /dimensions` → `200 {rows, columns}`.
  - `POST /frame` (`{rows, columns, data}`) → `204` depois de escrever no PCA9685; `422`
    `dimensions_mismatch`/`invalid_frame`; `400 invalid_json`; `413` acima de 1 MiB.
  - Toda rota exige `Authorization: Bearer $DISPLAY_TOKEN` (`401 unauthorized`). Erros no formato
    `{"error":{"code","message"}}`.
  - `--simular`: não usa o I2C, só desenha o quadro no log (`#` ligado, `.` desligado).
  - Ao subir, todas as bobinas ficam desligadas; ao parar (SIGTERM/Ctrl+C), desliga todas de novo.
- `display.py` — valida o quadro (dimensão, tamanho, `0`/`1`) e aplica no PCA9685 pelo mapeamento.
- `config.json` — dimensões, porta, frequência do PWM e `pixels`: um par `[endereço, canal]` por pixel,
  em ordem de linha. É aqui que se acerta fiação fora de ordem. Ao subir, a config é validada (tamanho,
  canal de 0 a 15, pares repetidos).
- `pca9685.py` — driver mínimo do PCA9685 (registradores direto, `smbus2`).
- `matriz_interativa.py` — ferramenta de bancada: padrão `10110`, intensidade `3 50`, `off`, `q`.
- `ferrofluid-display.service` — unit do `systemd`.
- Testes (`unittest`, sem dependências): `cd App/firmware && python3 -m unittest`.

## Rodar sem o Pi (modo simulação)

```bash
cd App/firmware
DISPLAY_TOKEN=<mesmo valor do .env> python3 servidor.py --simular
```

Com o backend no Docker, `DISPLAY_URL=http://host.docker.internal:8000` (ver [infra](./infra.md)).

## Instalar no Pi

Do computador, na raiz do repositório:

```bash
scp -r App/firmware <usuario>@<host>.local:~/
```

No Pi (o usuário precisa estar no grupo `i2c`):

```bash
sudo apt install -y python3-smbus2
echo "DISPLAY_TOKEN=<mesmo valor do .env do backend>" | sudo tee /etc/ferrofluid-display.env
sudo chmod 600 /etc/ferrofluid-display.env
sed "s/USUARIO/$USER/g" ~/firmware/ferrofluid-display.service | sudo tee /etc/systemd/system/ferrofluid-display.service
sudo systemctl daemon-reload && sudo systemctl enable --now ferrofluid-display
journalctl -u ferrofluid-display -f    # log
```

Para atualizar, copie a pasta de novo e rode `sudo systemctl restart ferrofluid-display`. No backend,
`DISPLAY_URL=http://<IP fixo do Pi>:8000`. Reserve o IP no roteador: o container não resolve `.local`.

## Animação (implementado (falta validar no Pi e medir a duração mínima por quadro))

`POST /animation` (mesmo token), com a sequência inteira; o firmware toca sozinho, com relógio próprio, até
30 s, e apaga todas as bobinas no fim. `/frame` ou `/animation` válidos cancelam a animação em curso.
Contrato e regras de tempo: [ADR 0008](../adr/0008-animacao.md).

## Pendências

- **Segurança:** um quadro mantém as bobinas energizadas até o próximo, sem desligamento automático. Volta
  à mesa depois de medir corrente e temperatura (ADR 0007).
- Duração mínima por quadro da animação: a medir na bancada (ADR 0008).
- A corrente real por eletroímã e o aquecimento do ULN2803 não foram medidos (ADR 0001).

## A definir

- Estrutura de módulos para a matriz final (sensores de corrente/temperatura).
- Estratégia de atualização (o glossário cita OTA como `git pull` + restart de serviço `systemd`).
