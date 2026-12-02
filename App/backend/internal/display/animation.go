package display

import (
	"context"
	"fmt"
)

const (
	CodeInvalidAnimation = "invalid_animation"

	// MaxAnimationMS é a duração total máxima de uma animação, em milissegundos (ADR 0008).
	MaxAnimationMS = 30000
	// MinFrameMS é o menor intervalo entre quadros, em milissegundos. Provisório: depende de
	// medir o ferrofluido na bancada (ADR 0008). Deve concordar com FRAME_MS_MIN do firmware.
	MinFrameMS = 200
)

// Animation é a animação na forma da API: uma sequência de quadros achatados em ordem de linha.
// Repeat nulo significa repetir até o limite de duração.
type Animation struct {
	Rows    int     `json:"rows"`
	Columns int     `json:"columns"`
	FrameMS int     `json:"frame_ms"`
	Repeat  *int    `json:"repeat"`
	Frames  [][]int `json:"frames"`
}

// AnimationSink entrega uma animação ao display.
type AnimationSink interface {
	SendAnimation(ctx context.Context, a Animation) error
}

// Validate confere a forma da animação e os limites de duração, na mesma ordem de regras do
// firmware, e devolve o primeiro erro. A dimensão é conferida pelo próprio display (ADR 0007).
func (a Animation) Validate() error {
	if len(a.Frames) == 0 {
		return &ValidationError{Code: CodeInvalidAnimation, Message: "frames deve ter ao menos 1 quadro"}
	}
	if a.FrameMS < MinFrameMS || a.FrameMS > MaxAnimationMS {
		return &ValidationError{
			Code:    CodeInvalidAnimation,
			Message: fmt.Sprintf("frame_ms deve estar entre %d e %d", MinFrameMS, MaxAnimationMS),
		}
	}
	if a.Repeat != nil && *a.Repeat < 1 {
		return &ValidationError{Code: CodeInvalidAnimation, Message: "repeat deve ser maior ou igual a 1, ou null"}
	}
	// Compara por divisão antes de multiplicar, para Repeat enorme não estourar o inteiro.
	if len(a.Frames) > MaxAnimationMS/a.FrameMS {
		return &ValidationError{
			Code:    CodeInvalidAnimation,
			Message: fmt.Sprintf("uma volta dura mais que o limite de %d ms", MaxAnimationMS),
		}
	}
	volta := len(a.Frames) * a.FrameMS
	if a.Repeat != nil && *a.Repeat > MaxAnimationMS/volta {
		return &ValidationError{
			Code:    CodeInvalidAnimation,
			Message: fmt.Sprintf("a animação dura mais que o limite de %d ms", MaxAnimationMS),
		}
	}
	for i, dados := range a.Frames {
		f := Frame{Rows: a.Rows, Columns: a.Columns, Data: dados}
		if err := f.Validate(); err != nil {
			ve := err.(*ValidationError) // Frame.Validate só devolve *ValidationError
			return &ValidationError{Code: ve.Code, Message: fmt.Sprintf("frames[%d]: %s", i, ve.Message)}
		}
	}
	return nil
}
