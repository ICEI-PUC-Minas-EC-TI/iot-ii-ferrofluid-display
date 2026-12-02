package animations

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/display"
)

func init() { gin.SetMode(gin.ReleaseMode) }

type fakeSink struct {
	recebido []display.Animation
	err      error
}

func (f *fakeSink) SendAnimation(_ context.Context, a display.Animation) error {
	f.recebido = append(f.recebido, a)
	return f.err
}

// roteador monta o grupo protegido com a autenticação real e devolve um token válido.
func roteador(t *testing.T, sink display.AnimationSink) (*gin.Engine, string) {
	t.Helper()
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	tokens := auth.NewTokens([]byte("segredo-de-teste"))
	token, _, err := tokens.Issue(1, time.Hour, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	r := gin.New()
	g := r.Group("/api/v1", auth.Require(tokens, time.Now))
	NewHandler(NewService(sink, logger), logger).Register(g)
	return r, token
}

func enviar(r *gin.Engine, token, corpo string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/animations", strings.NewReader(corpo))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

const animacaoValida = `{"rows":1,"columns":2,"frame_ms":200,"repeat":2,"frames":[[1,0],[0,1]]}`

func TestEnviaAnimacaoValida(t *testing.T) {
	sink := &fakeSink{}
	r, token := roteador(t, sink)
	w := enviar(r, token, animacaoValida)
	if w.Code != http.StatusNoContent {
		t.Fatalf("status = %d, quer 204 (%s)", w.Code, w.Body)
	}
	if len(sink.recebido) != 1 {
		t.Fatalf("sink chamado %d vezes, quer 1", len(sink.recebido))
	}
	a := sink.recebido[0]
	if a.Rows != 1 || a.Columns != 2 || a.FrameMS != 200 || a.Repeat == nil || *a.Repeat != 2 || len(a.Frames) != 2 {
		t.Errorf("animação decodificada = %+v", a)
	}
}

func TestRepeatNuloEOmitidoSaoAceitos(t *testing.T) {
	for nome, corpo := range map[string]string{
		"nulo":    `{"rows":1,"columns":2,"frame_ms":200,"repeat":null,"frames":[[1,0]]}`,
		"omitido": `{"rows":1,"columns":2,"frame_ms":200,"frames":[[1,0]]}`,
	} {
		t.Run(nome, func(t *testing.T) {
			sink := &fakeSink{}
			r, token := roteador(t, sink)
			if w := enviar(r, token, corpo); w.Code != http.StatusNoContent {
				t.Fatalf("status = %d, quer 204 (%s)", w.Code, w.Body)
			}
			if len(sink.recebido) != 1 || sink.recebido[0].Repeat != nil {
				t.Errorf("recebido = %+v, quer 1 animação com Repeat nulo", sink.recebido)
			}
		})
	}
}

func TestSemTokenDevolve401(t *testing.T) {
	sink := &fakeSink{}
	r, _ := roteador(t, sink)
	if w := enviar(r, "", animacaoValida); w.Code != http.StatusUnauthorized {
		t.Errorf("status = %d, quer 401", w.Code)
	}
	if len(sink.recebido) != 0 {
		t.Error("sink não deveria ser chamado")
	}
}

func TestValidacaoFalhaSemChamarOSink(t *testing.T) {
	sink := &fakeSink{}
	r, token := roteador(t, sink)
	w := enviar(r, token, `{"rows":1,"columns":2,"frame_ms":10,"frames":[[1,0]]}`)
	if w.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, quer 422", w.Code)
	}
	if !strings.Contains(w.Body.String(), display.CodeInvalidAnimation) {
		t.Errorf("corpo = %s, quer o código %s", w.Body, display.CodeInvalidAnimation)
	}
	if len(sink.recebido) != 0 {
		t.Error("sink não deveria ser chamado")
	}
}

func TestValidationErrorDoSinkViraUnprocessableEntity(t *testing.T) {
	sink := &fakeSink{err: &display.ValidationError{Code: "dimension_mismatch", Message: "dimensões diferentes"}}
	r, token := roteador(t, sink)
	w := enviar(r, token, animacaoValida)
	if w.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, quer 422", w.Code)
	}
	if !strings.Contains(w.Body.String(), "dimension_mismatch") {
		t.Errorf("corpo = %s", w.Body)
	}
}

func TestDisplayIndisponivelDevolve502(t *testing.T) {
	sink := &fakeSink{err: display.ErrUnavailable}
	r, token := roteador(t, sink)
	w := enviar(r, token, animacaoValida)
	if w.Code != http.StatusBadGateway {
		t.Fatalf("status = %d, quer 502", w.Code)
	}
	if !strings.Contains(w.Body.String(), "display_unavailable") {
		t.Errorf("corpo = %s", w.Body)
	}
}

func TestJSONInvalidoDevolve400(t *testing.T) {
	sink := &fakeSink{}
	r, token := roteador(t, sink)
	w := enviar(r, token, `{nao e json`)
	if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), "invalid_json") {
		t.Errorf("status = %d corpo = %s, quer 400 invalid_json", w.Code, w.Body)
	}
}

func TestCorpoAcimaDe1MiBDevolve413(t *testing.T) {
	sink := &fakeSink{}
	r, token := roteador(t, sink)
	corpo := `{"rows":1,"columns":1,"frame_ms":200,"frames":[[1]],"x":"` + strings.Repeat("a", 1<<20) + `"}`
	w := enviar(r, token, corpo)
	if w.Code != http.StatusRequestEntityTooLarge || !strings.Contains(w.Body.String(), "payload_too_large") {
		t.Errorf("status = %d corpo = %.80s, quer 413 payload_too_large", w.Code, w.Body)
	}
	if len(sink.recebido) != 0 {
		t.Error("sink não deveria ser chamado")
	}
}
