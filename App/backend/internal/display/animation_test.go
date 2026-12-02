package display

import (
	"errors"
	"math"
	"testing"
)

func TestAnimationValidate(t *testing.T) {
	dois := 2
	zero := 0
	enorme := math.MaxInt32
	quadros := func(n int) [][]int {
		q := make([][]int, n)
		for i := range q {
			q[i] = []int{0, 1}
		}
		return q
	}
	casos := []struct {
		nome string
		anim Animation
		code string // vazio = válida
	}{
		{"válida com repeat nulo", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Frames: quadros(2)}, ""},
		{"válida com repeat 2", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: &dois, Frames: quadros(2)}, ""},
		{"sem quadros", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS}, CodeInvalidAnimation},
		{"quadro com valor 2", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Frames: [][]int{{0, 2}}}, CodeInvalidFrame},
		{"quadro com tamanho incoerente", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Frames: [][]int{{0}}}, CodeInvalidFrame},
		{"frame_ms abaixo do mínimo", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS - 1, Frames: quadros(1)}, CodeInvalidAnimation},
		{"frame_ms acima do limite", Animation{Rows: 1, Columns: 2, FrameMS: MaxAnimationMS + 1, Frames: quadros(1)}, CodeInvalidAnimation},
		{"repeat 0", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: &zero, Frames: quadros(1)}, CodeInvalidAnimation},
		{"uma volta acima do limite", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Frames: quadros(MaxAnimationMS/MinFrameMS + 1)}, CodeInvalidAnimation},
		{"repeat finito acima do limite", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: &enorme, Frames: quadros(1)}, CodeInvalidAnimation},
		{"repeat no limite exato", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: intPtr(MaxAnimationMS / MinFrameMS), Frames: quadros(1)}, ""},
		{"repeat um acima do limite", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: intPtr(MaxAnimationMS/MinFrameMS + 1), Frames: quadros(1)}, CodeInvalidAnimation},
		{"repeat MaxInt64", Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Repeat: intPtr(math.MaxInt64), Frames: quadros(1)}, CodeInvalidAnimation},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			err := c.anim.Validate()
			if c.code == "" {
				if err != nil {
					t.Fatalf("erro inesperado: %v", err)
				}
				return
			}
			var ve *ValidationError
			if !errors.As(err, &ve) || ve.Code != c.code {
				t.Fatalf("err = %v, quer ValidationError %s", err, c.code)
			}
		})
	}
}

func intPtr(n int) *int { return &n }
