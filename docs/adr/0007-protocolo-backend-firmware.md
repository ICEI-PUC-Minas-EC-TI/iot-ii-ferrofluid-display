# 0007 — Protocolo backend → firmware: HTTP, com o backend chamando o Pi

- **Status:** Aceito; implementado (falta validar no Pi com o backend)
- **Fase da timeline:** Fase 8 — Integração
- **Depende de:** [ADR 0001](./0001-driver-eletroima-i2c-vs-spi.md), [ADR 0002](./0002-plataforma-rpi5-vs-teensy.md), [ADR 0004](./0004-backend.md)

## Contexto

O backend entrega quadros ao display por trás de `display.Sink`, que até aqui é um `LogSink` falso. Com a
rota I2C no Raspberry Pi 5 decidida, falta o protocolo real. O backend roda hoje no computador de
desenvolvimento (Docker) e deve ir depois para uma máquina na AWS; o Pi fica na rede de casa, atrás de NAT.
A timeline cita AWS IoT Core / MQTT, mas o backend implementado é Go + HTTP ([ADR 0004](./0004-backend.md)).

## Alternativas consideradas

- **MQTT / AWS IoT Core (timeline, Fase 7):** atravessa NAT e é o padrão para IoT, mas exige broker e outra
  stack ao lado do backend Go já pronto. Descartado.
- **Pi faz polling (`GET` a cada N ms):** atravessa NAT; atraso de até N ms e muita requisição vazia.
- **Pi faz long-polling:** atravessa NAT, entrega quase imediata, só HTTP; mais complexo, e o envio deixa de
  ser síncrono (o backend não sabe na hora se o display aplicou o quadro).
- **Backend guarda as dimensões em cache:** menos chamadas ao Pi, mas o cache envelhece e o backend pode subir
  antes do Pi. Descartado.
- **Manter o `LogSink` quando `DISPLAY_URL` estiver vazio:** dois caminhos no backend e dimensões falsas de
  volta ao `.env`. Descartado em favor do modo simulação no firmware.

## Decisão

Decidido em 2026-11-30 via `/grill-with-docs`.

- **O backend chama o Pi por HTTP** (rede local). O Pi é servidor HTTP na porta 8000. Escolhido por ser o
  mais simples e manter o envio síncrono; na migração para a AWS, um proxy/túnel resolve o NAT e só a
  `DISPLAY_URL` muda.
- **Um display só** no sistema.
- **Contrato do Pi** (mesmo formato de erro do backend, `{"error":{"code","message"}}`):
  - `GET /dimensions` → `200 {rows, columns}`.
  - `POST /frame` com `{rows, columns, data}` → `204` **só depois de escrever no PCA9685**; `422`
    `dimensions_mismatch` / `invalid_frame`; `401 unauthorized`.
  - Autenticação por token compartilhado: `Authorization: Bearer <DISPLAY_TOKEN>`.
- **Dimensões:** o firmware é a fonte da verdade. `DISPLAY_ROWS`/`DISPLAY_COLS` saem do backend.
  `GET /api/v1/display` consulta o Pi na hora, sem cache.
- **Validação em `POST /api/v1/frames`:** o backend confere só `0`/`1` e `len(data) == rows × columns`; o Pi
  confere as dimensões, e o `422` dele é repassado com o mesmo código.
- **Favoritos:** `POST /api/v1/favorites` valida só a forma do quadro, sem consultar o Pi; salvar não depende
  do display estar ligado. Dimensão divergente aparece como `422` no envio do favorito (decidido em
  2026-11-30, no plano de implementação).
- **Falhas:** timeout de 2 s. Timeout, conexão recusada, `401`, `5xx` ou resposta inválida do Pi →
  `502 display_unavailable`, com o detalhe só no log. Só o `204` do Pi conta como enviado com sucesso (entra
  no histórico).
- **Configuração do backend:** `DISPLAY_URL` (IP fixo reservado no roteador; o container Docker não resolve
  `.local`) e `DISPLAY_TOKEN`.
- **Firmware:** Python, serviço `systemd`, servidor HTTP da biblioteca padrão. O mapeamento índice → módulo
  PCA9685/canal vive só na configuração do firmware. Ao ligar, todas as bobinas ficam desligadas até o
  primeiro quadro.
- **Modo simulação** (`--simular`): o firmware serve o mesmo contrato sem tocar no I2C, só registrando no log.
  É como se desenvolve sem o Pi. O `LogSink` sai do backend.

## Consequências

- Fora da rede local, o backend não alcança o Pi sem proxy ou túnel: a migração para a AWS depende disso.
- Sem o Pi (ou o firmware em modo simulação) no ar, `GET /api/v1/display` responde `502`; o frontend usa o
  último tamanho conhecido ([ADR 0005](./0005-integracao-frontend-backend.md)).
- **Pendência de segurança:** um quadro mantém as bobinas energizadas até o próximo. Sem desligamento
  automático por enquanto; volta à mesa depois de medir corrente e temperatura.
