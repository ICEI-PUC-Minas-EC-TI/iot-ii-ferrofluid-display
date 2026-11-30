package httpapi_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/display"
	"ferrofluid-display/backend/internal/frames"
	"ferrofluid-display/backend/internal/httpapi"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.ReleaseMode)
	os.Exit(m.Run())
}

type okPinger struct{}

func (okPinger) PingContext(context.Context) error { return nil }

// sinkFalso imita o firmware: tem dimensões (2x3 se não informadas), recusa quadro de outro
// tamanho e, com err, finge estar fora do ar.
type sinkFalso struct {
	err      error
	dims     display.Dimensions
	recebido []display.Frame
}

func (s *sinkFalso) dimensoes() display.Dimensions {
	if s.dims == (display.Dimensions{}) {
		return display.Dimensions{Rows: 2, Columns: 3}
	}
	return s.dims
}

func (s *sinkFalso) Dimensions(context.Context) (display.Dimensions, error) {
	return s.dimensoes(), s.err
}

func (s *sinkFalso) Send(_ context.Context, f display.Frame) error {
	if s.err != nil {
		return s.err
	}
	if d := s.dimensoes(); f.Rows != d.Rows || f.Columns != d.Columns {
		return &display.ValidationError{Code: display.CodeDimensionsMismatch, Message: "dimensão diferente"}
	}
	s.recebido = append(s.recebido, f)
	return nil
}

type memHistory struct {
	mu      sync.Mutex
	entries map[uint][]frames.HistoryEntry
	next    uint
}

func (m *memHistory) Add(_ context.Context, userID uint, f display.Frame) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.next++
	e := frames.HistoryEntry{ID: m.next, UserID: userID, Rows: f.Rows, Columns: f.Columns, Data: f.Data, CreatedAt: time.Date(2026, 10, 23, 12, 0, 0, 0, time.UTC)}
	m.entries[userID] = append([]frames.HistoryEntry{e}, m.entries[userID]...)
	return nil
}

func (m *memHistory) List(_ context.Context, userID uint) ([]frames.HistoryEntry, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return append([]frames.HistoryEntry(nil), m.entries[userID]...), nil
}

func (m *memHistory) Clear(_ context.Context, userID uint) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.entries, userID)
	return nil
}

type ambiente struct {
	router *gin.Engine
	tokens *auth.Tokens
}

func novoAmbiente(sink *sinkFalso) ambiente {
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	tokens := auth.NewTokens([]byte("segredo-de-teste-com-32-caracteres!"))
	hist := &memHistory{entries: map[uint][]frames.HistoryEntry{}}
	svc := frames.NewService(sink, hist, logger)
	r := httpapi.NewRouter(logger, okPinger{}, auth.Require(tokens, time.Now), httpapi.Routes{
		Protected: []httpapi.Registrar{display.NewHandler(sink, logger), frames.NewHandler(svc, logger)},
	})
	return ambiente{r, tokens}
}

func (a ambiente) chama(userID uint, method, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if userID != 0 {
		tok, _, _ := a.tokens.Issue(userID, time.Hour, time.Now())
		req.Header.Set("Authorization", "Bearer "+tok)
	}
	a.router.ServeHTTP(rec, req)
	return rec
}

func TestGetDisplay(t *testing.T) {
	rec := novoAmbiente(&sinkFalso{}).chama(1, http.MethodGet, "/api/v1/display", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if got := rec.Body.String(); got != `{"rows":2,"columns":3}` {
		t.Errorf("corpo = %s", got)
	}
}

func TestGetDisplayIndisponivel(t *testing.T) {
	rec := novoAmbiente(&sinkFalso{err: errors.New("segredo interno")}).chama(1, http.MethodGet, "/api/v1/display", "")
	if rec.Code != http.StatusBadGateway || !strings.Contains(rec.Body.String(), `"display_unavailable"`) {
		t.Fatalf("status = %d, corpo = %s", rec.Code, rec.Body)
	}
	if strings.Contains(rec.Body.String(), "segredo") {
		t.Errorf("o detalhe do erro vazou: %s", rec.Body)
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
			rec := novoAmbiente(c.sink).chama(1, http.MethodPost, "/api/v1/frames", c.body)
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
	rec := novoAmbiente(&sinkFalso{}).chama(1, http.MethodPost, "/api/v1/frames", grande)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("status = %d, quer 413", rec.Code)
	}
}

func TestRotasProtegidasExigemToken(t *testing.T) {
	a := novoAmbiente(&sinkFalso{})
	for _, rota := range []struct{ method, path string }{
		{http.MethodGet, "/api/v1/display"},
		{http.MethodPost, "/api/v1/frames"},
		{http.MethodGet, "/api/v1/frames/history"},
		{http.MethodDelete, "/api/v1/frames/history"},
	} {
		if rec := a.chama(0, rota.method, rota.path, ""); rec.Code != http.StatusUnauthorized {
			t.Errorf("%s %s sem token: status = %d, quer 401", rota.method, rota.path, rec.Code)
		}
	}
	if rec := a.chama(0, http.MethodGet, "/health", ""); rec.Code != http.StatusOK {
		t.Errorf("/health sem token: status = %d, quer 200", rec.Code)
	}
}

func TestHistoricoHTTP(t *testing.T) {
	a := novoAmbiente(&sinkFalso{})
	const h = "/api/v1/frames/history"

	if rec := a.chama(1, http.MethodGet, h, ""); rec.Code != 200 || rec.Body.String() != `{"items":[]}` {
		t.Fatalf("vazio: status=%d corpo=%s", rec.Code, rec.Body)
	}

	a.chama(1, http.MethodPost, "/api/v1/frames", `{"rows":2,"columns":3,"data":[0,0,0,0,0,0]}`)
	a.chama(1, http.MethodPost, "/api/v1/frames", `{"rows":2,"columns":3,"data":[1,1,1,1,1,1]}`)
	a.chama(2, http.MethodPost, "/api/v1/frames", `{"rows":2,"columns":3,"data":[0,1,0,1,0,1]}`)

	rec := a.chama(1, http.MethodGet, h, "")
	want := `{"items":[` +
		`{"id":2,"rows":2,"columns":3,"data":[1,1,1,1,1,1],"createdAt":"2026-10-23T12:00:00Z"},` +
		`{"id":1,"rows":2,"columns":3,"data":[0,0,0,0,0,0],"createdAt":"2026-10-23T12:00:00Z"}]}`
	if rec.Code != 200 || rec.Body.String() != want {
		t.Errorf("usuário 1: status=%d corpo=%s", rec.Code, rec.Body)
	}

	if rec := a.chama(1, http.MethodDelete, h, ""); rec.Code != 204 {
		t.Errorf("delete: status = %d", rec.Code)
	}
	if rec := a.chama(1, http.MethodDelete, h, ""); rec.Code != 204 {
		t.Errorf("delete repetido: status = %d, quer 204", rec.Code)
	}
	if rec := a.chama(1, http.MethodGet, h, ""); rec.Body.String() != `{"items":[]}` {
		t.Errorf("usuário 1 deveria estar vazio: %s", rec.Body)
	}
	if rec := a.chama(2, http.MethodGet, h, ""); !strings.Contains(rec.Body.String(), `"id":3`) {
		t.Errorf("usuário 2 deveria manter o item: %s", rec.Body)
	}
}
