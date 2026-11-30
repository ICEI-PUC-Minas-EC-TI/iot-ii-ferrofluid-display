// Package display define o quadro, o contrato com o display físico e a validação.
package display

import (
	"context"
	"errors"
	"fmt"
)

const (
	CodeInvalidFrame       = "invalid_frame"
	CodeDimensionsMismatch = "dimensions_mismatch"
)

type Dimensions struct {
	Rows    int
	Columns int
}

// Frame é o quadro na forma da API: Data achatado em ordem de linha, com 0 ou 1 por pixel.
type Frame struct {
	Rows    int   `json:"rows"`
	Columns int   `json:"columns"`
	Data    []int `json:"data"`
}

// Sink entrega um quadro ao display.
type Sink interface {
	Send(ctx context.Context, f Frame) error
}

// Display é o display físico: informa as próprias dimensões e recebe quadros (ADR 0007).
type Display interface {
	Sink
	Dimensions(ctx context.Context) (Dimensions, error)
}

// ErrUnavailable indica que o display não respondeu como esperado (timeout, conexão, token,
// erro interno ou resposta inválida). Vira 502 display_unavailable na API.
var ErrUnavailable = errors.New("display indisponível")

type ValidationError struct {
	Code    string
	Message string
}

func (e *ValidationError) Error() string { return e.Message }

// Validate confere primeiro a dimensão contra a do display e depois o conteúdo,
// e devolve só o primeiro erro.
func (f Frame) Validate(d Dimensions) error {
	if f.Rows != d.Rows || f.Columns != d.Columns {
		return &ValidationError{
			Code:    CodeDimensionsMismatch,
			Message: fmt.Sprintf("o display tem %d linhas e %d colunas, o quadro tem %d e %d", d.Rows, d.Columns, f.Rows, f.Columns),
		}
	}
	if len(f.Data) != f.Rows*f.Columns {
		return &ValidationError{
			Code:    CodeInvalidFrame,
			Message: fmt.Sprintf("data deve ter %d itens, tem %d", f.Rows*f.Columns, len(f.Data)),
		}
	}
	for i, v := range f.Data {
		if v != 0 && v != 1 {
			return &ValidationError{Code: CodeInvalidFrame, Message: fmt.Sprintf("data[%d] deve ser 0 ou 1", i)}
		}
	}
	return nil
}
