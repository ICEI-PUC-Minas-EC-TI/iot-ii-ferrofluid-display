package httpapi_test

import (
	"context"
	"errors"
	"github.com/gin-gonic/gin"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"ferrofluid-display/backend/internal/display"
	"ferrofluid-display/backend/internal/frames"
	"ferrofluid-display/backend/internal/httpapi"
)

type okPinger struct{}

func (okPinger) PingContext(context.Context) error { return nil }

type sinkFalso struct {
	err      error
	recebido []display.Frame
}

func (s *sinkFalso) Send(_ context.Context, f display.Frame) error {
	s.recebido = append(s.recebido, f)
	return s.err
}

func chama(sink *sinkFalso, method, path, body string) *httptest.ResponseRecorder {
	dims := display.Dimensions{Rows: 2, Columns: 3}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	r := httpapi.NewRouter(logger, okPinger{},
		display.NewHandler(dims),
		frames.NewHandler(frames.NewService(sink, dims), logger),
	)
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(rec, req)
	return rec
}

func TestGetDisplay(t *testing.T) {
	rec := chama(&sinkFalso{}, http.MethodGet, "/api/v1/display", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if got := rec.Body.String(); got != `{"rows":2,"columns":3}` {
		t.Errorf("corpo = %s", got)
	}
}

func TestPostFrames(t *testing.T) {
	validos := `{"rows":2,"columns":3,"data":[0,1,0,1,1,0]}`
	casos := []struct {
		nome   string
		body   string
		sink   *sinkFalso
		status int
		code   string
	}{
		{"sucesso", validos, &sinkFalso{}, 204, ""},
		{"json malformado", `{"rows":`, &sinkFalso{}, 400, "invalid_json"},
		{"tipo errado", `{"rows":2,"columns":3,"data":"abc"}`, &sinkFalso{}, 400, "invalid_json"},
		{"tamanho incoerente", `{"rows":2,"columns":3,"data":[0,1]}`, &sinkFalso{}, 422, "invalid_frame"},
		{"valor fora de 0/1", `{"rows":2,"columns":3,"data":[0,1,0,1,2,0]}`, &sinkFalso{}, 422, "invalid_frame"},
		{"dimensão diferente", `{"rows":3,"columns":3,"data":[0,0,0,0,0,0,0,0,0]}`, &sinkFalso{}, 422, "dimensions_mismatch"},
		{"display indisponível", validos, &sinkFalso{err: errors.New("segredo interno")}, 502, "display_unavailable"},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			rec := chama(c.sink, http.MethodPost, "/api/v1/frames", c.body)
			if rec.Code != c.status {
				t.Fatalf("status = %d, quer %d (corpo %s)", rec.Code, c.status, rec.Body)
			}
			if c.code == "" {
				if len(c.sink.recebido) != 1 {
					t.Errorf("sink recebeu %d quadros, quer 1", len(c.sink.recebido))
				}
				return
			}
			if !strings.Contains(rec.Body.String(), `"code":"`+c.code+`"`) {
				t.Errorf("corpo = %s, quer code %s", rec.Body, c.code)
			}
			if strings.Contains(rec.Body.String(), "segredo") {
				t.Errorf("corpo vaza o erro interno: %s", rec.Body)
			}
		})
	}
}

func TestPostFramesRejeitaCorpoGrande(t *testing.T) {
	grande := `{"rows":1,"columns":1,"data":[` + strings.Repeat("0,", 600_000) + `0]}`
	rec := chama(&sinkFalso{}, http.MethodPost, "/api/v1/frames", grande)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("status = %d, quer 413", rec.Code)
	}
}

func TestMain(m *testing.M) {
	gin.SetMode(gin.ReleaseMode)
	os.Exit(m.Run())
}
