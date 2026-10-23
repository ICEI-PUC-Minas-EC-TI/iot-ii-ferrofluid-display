package display

import (
	"errors"
	"testing"
)

var dims = Dimensions{Rows: 2, Columns: 3}

func TestValidate(t *testing.T) {
	casos := []struct {
		nome  string
		frame Frame
		code  string // vazio = válido
	}{
		{"válido", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, 1, 0}}, ""},
		{"linhas diferentes", Frame{Rows: 3, Columns: 3, Data: make([]int, 9)}, CodeDimensionsMismatch},
		{"colunas diferentes", Frame{Rows: 2, Columns: 4, Data: make([]int, 8)}, CodeDimensionsMismatch},
		{"tamanho incoerente", Frame{Rows: 2, Columns: 3, Data: []int{0, 1}}, CodeInvalidFrame},
		{"valor 2", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, 2, 0}}, CodeInvalidFrame},
		{"valor negativo", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, -1, 0}}, CodeInvalidFrame},
		{"dimensão errada vence conteúdo inválido", Frame{Rows: 9, Columns: 9, Data: []int{7}}, CodeDimensionsMismatch},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			err := c.frame.Validate(dims)
			if c.code == "" {
				if err != nil {
					t.Fatalf("erro inesperado: %v", err)
				}
				return
			}
			var ve *ValidationError
			if !errors.As(err, &ve) || ve.Code != c.code {
				t.Fatalf("err = %v, quer ValidationError com code %q", err, c.code)
			}
		})
	}
}
