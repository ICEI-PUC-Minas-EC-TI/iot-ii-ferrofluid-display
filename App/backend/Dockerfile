FROM golang:1.25-alpine AS base

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

# Desenvolvimento: código montado por volume, recompila e reinicia com air.
FROM base AS dev
RUN go install github.com/air-verse/air@v1.65.0
CMD ["air", "-c", ".air.toml"]

FROM base AS builder
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/backend ./cmd/server

FROM alpine:3.20

RUN apk add --no-cache ca-certificates

COPY --from=builder /out/backend /usr/local/bin/backend

EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/backend"]
