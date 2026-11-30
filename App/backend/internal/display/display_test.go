package display

import (
	"errors"
	"testing"
)

func TestValidate(t *testing.T) {
	casos := []struct {
		nome  string
		frame Frame
		code  string // vazio = válido
	}{
		{"válido", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, 1, 0}}, ""},
		{"outro tamanho também é válido (o display confere)", Frame{Rows: 3, Columns: 3, Data: make([]int, 9)}, ""},
		{"linhas zeradas", Frame{Rows: 0, Columns: 3, Data: []int{}}, CodeInvalidFrame},
		{"colunas negativas", Frame{Rows: 2, Columns: -3, Data: []int{}}, CodeInvalidFrame},
		{"tamanho incoerente", Frame{Rows: 2, Columns: 3, Data: []int{0, 1}}, CodeInvalidFrame},
		{"valor 2", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, 2, 0}}, CodeInvalidFrame},
		{"valor negativo", Frame{Rows: 2, Columns: 3, Data: []int{0, 1, 0, 1, -1, 0}}, CodeInvalidFrame},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			err := c.frame.Validate()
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
