package display

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

const tokenTeste = "token-de-teste"

// firmwareFalso imita o servidor do firmware: exige o token e responde com o handler dado.
func firmwareFalso(t *testing.T, h http.HandlerFunc) *HTTPClient {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+tokenTeste {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		h(w, r)
	}))
	t.Cleanup(srv.Close)
	return NewHTTPClient(srv.URL+"/", tokenTeste)
}

func responde(status int, corpo string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(corpo))
	}
}

func TestDimensions(t *testing.T) {
	c := firmwareFalso(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/dimensions" {
			t.Errorf("requisição = %s %s", r.Method, r.URL.Path)
		}
		_, _ = w.Write([]byte(`{"rows":1,"columns":5}`))
	})
	d, err := c.Dimensions(context.Background())
	if err != nil || d != (Dimensions{Rows: 1, Columns: 5}) {
		t.Fatalf("d = %+v, err = %v", d, err)
	}
}

func TestDimensionsIndisponivel(t *testing.T) {
	casos := map[string]http.HandlerFunc{
		"500":             responde(500, "boom"),
		"json inválido":   responde(200, "{"),
		"dimensão zerada": responde(200, `{"rows":0,"columns":5}`),
	}
	for nome, h := range casos {
		t.Run(nome, func(t *testing.T) {
			if _, err := firmwareFalso(t, h).Dimensions(context.Background()); !errors.Is(err, ErrUnavailable) {
				t.Errorf("err = %v, quer ErrUnavailable", err)
			}
		})
	}
}

func TestSendEntregaOQuadro(t *testing.T) {
	var recebido Frame
	c := firmwareFalso(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/frame" {
			t.Errorf("requisição = %s %s", r.Method, r.URL.Path)
		}
		if err := json.NewDecoder(r.Body).Decode(&recebido); err != nil {
			t.Error(err)
		}
		w.WriteHeader(http.StatusNoContent)
	})
	f := Frame{Rows: 1, Columns: 2, Data: []int{1, 0}}
	if err := c.Send(context.Background(), f); err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if recebido.Rows != 1 || recebido.Columns != 2 || len(recebido.Data) != 2 || recebido.Data[0] != 1 {
		t.Errorf("firmware recebeu %+v", recebido)
	}
}

func TestSendRepassaRecusaDoFirmware(t *testing.T) {
	c := firmwareFalso(t, responde(422, `{"error":{"code":"dimensions_mismatch","message":"o display tem 1 linhas"}}`))
	err := c.Send(context.Background(), Frame{Rows: 2, Columns: 2, Data: []int{0, 0, 0, 0}})
	var ve *ValidationError
	if !errors.As(err, &ve) || ve.Code != CodeDimensionsMismatch || ve.Message != "o display tem 1 linhas" {
		t.Fatalf("err = %v, quer ValidationError dimensions_mismatch", err)
	}
}

func TestSendIndisponivel(t *testing.T) {
	casos := map[string]http.HandlerFunc{
		"500":                responde(500, "boom"),
		"422 sem código":     responde(422, `{"error":{"code":"outro"}}`),
		"422 não JSON":       responde(422, "x"),
		"200 em vez de 204":  responde(200, ""),
		"token errado (401)": nil,
	}
	for nome, h := range casos {
		t.Run(nome, func(t *testing.T) {
			c := firmwareFalso(t, h)
			if h == nil {
				c.token = "errado"
			}
			if err := c.Send(context.Background(), Frame{Rows: 1, Columns: 1, Data: []int{1}}); !errors.Is(err, ErrUnavailable) {
				t.Errorf("err = %v, quer ErrUnavailable", err)
			}
		})
	}
}

func TestSemConexaoOuTimeout(t *testing.T) {
	fechado := httptest.NewServer(http.NotFoundHandler())
	url := fechado.URL
	fechado.Close()
	if err := NewHTTPClient(url, tokenTeste).Send(context.Background(), Frame{}); !errors.Is(err, ErrUnavailable) {
		t.Errorf("sem conexão: err = %v, quer ErrUnavailable", err)
	}

	lento := firmwareFalso(t, func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-time.After(time.Second):
		case <-r.Context().Done():
		}
	})
	lento.client.Timeout = 50 * time.Millisecond
	if _, err := lento.Dimensions(context.Background()); !errors.Is(err, ErrUnavailable) {
		t.Errorf("timeout: err = %v, quer ErrUnavailable", err)
	}
}

func TestSendAnimationEntregaAAnimacao(t *testing.T) {
	var metodo, caminho, corpo string
	c := firmwareFalso(t, func(w http.ResponseWriter, r *http.Request) {
		metodo, caminho = r.Method, r.URL.Path
		b, _ := io.ReadAll(r.Body)
		corpo = string(b)
		w.WriteHeader(http.StatusNoContent)
	})
	a := Animation{Rows: 1, Columns: 2, FrameMS: MinFrameMS, Frames: [][]int{{1, 0}, {0, 1}}}
	if err := c.SendAnimation(context.Background(), a); err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if metodo != http.MethodPost || caminho != "/animation" {
		t.Errorf("requisição = %s %s", metodo, caminho)
	}
	quer := `{"rows":1,"columns":2,"frame_ms":200,"repeat":null,"frames":[[1,0],[0,1]]}`
	if corpo != quer {
		t.Errorf("corpo = %s, quer %s", corpo, quer)
	}
}

func TestSendAnimationRepassaRecusaDoFirmware(t *testing.T) {
	for _, code := range []string{CodeInvalidAnimation, CodeDimensionsMismatch} {
		t.Run(code, func(t *testing.T) {
			c := firmwareFalso(t, responde(422, `{"error":{"code":"`+code+`","message":"recusada"}}`))
			err := c.SendAnimation(context.Background(), Animation{Rows: 1, Columns: 1, FrameMS: MinFrameMS, Frames: [][]int{{1}}})
			var ve *ValidationError
			if !errors.As(err, &ve) || ve.Code != code || ve.Message != "recusada" {
				t.Fatalf("err = %v, quer ValidationError %s", err, code)
			}
		})
	}
}

func TestSendAnimationIndisponivel(t *testing.T) {
	casos := map[string]http.HandlerFunc{
		"500":                responde(500, "boom"),
		"422 sem código":     responde(422, `{"error":{"code":"outro"}}`),
		"token errado (401)": nil,
		"timeout": func(w http.ResponseWriter, r *http.Request) {
			select {
			case <-time.After(time.Second):
			case <-r.Context().Done():
			}
		},
	}
	for nome, h := range casos {
		t.Run(nome, func(t *testing.T) {
			c := firmwareFalso(t, h)
			if h == nil {
				c.token = "errado"
			}
			if nome == "timeout" {
				c.client.Timeout = 50 * time.Millisecond
			}
			a := Animation{Rows: 1, Columns: 1, FrameMS: MinFrameMS, Frames: [][]int{{1}}}
			if err := c.SendAnimation(context.Background(), a); !errors.Is(err, ErrUnavailable) {
				t.Errorf("err = %v, quer ErrUnavailable", err)
			}
		})
	}
}

var _ AnimationSink = (*HTTPClient)(nil)
