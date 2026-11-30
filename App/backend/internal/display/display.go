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

// Validate confere só a forma do quadro (tamanho coerente e valores 0/1) e devolve o primeiro
// erro. A dimensão é conferida pelo próprio display, que é quem a conhece (ADR 0007).
func (f Frame) Validate() error {
	if f.Rows <= 0 || f.Columns <= 0 {
		return &ValidationError{Code: CodeInvalidFrame, Message: "rows e columns devem ser positivos"}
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
