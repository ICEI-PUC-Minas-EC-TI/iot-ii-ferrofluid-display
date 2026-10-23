package httpapi

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
)

const origemFront = "http://localhost:5173"

func chamaCORS(metodo, caminho, origem string) *httptest.ResponseRecorder {
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	req := httptest.NewRequest(metodo, caminho, nil)
	if origem != "" {
		req.Header.Set("Origin", origem)
	}
	rec := httptest.NewRecorder()
	NewRouter(logger, fakePinger{}, nil, Routes{CORSOrigin: origemFront}).ServeHTTP(rec, req)
	return rec
}

func TestCORSPreflightDaOrigemPermitida(t *testing.T) {
	rec := chamaCORS(http.MethodOptions, "/api/v1/frames", origemFront)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("status = %d, quer 204", rec.Code)
	}
	h := rec.Header()
	if h.Get("Access-Control-Allow-Origin") != origemFront {
		t.Errorf("Allow-Origin = %q", h.Get("Access-Control-Allow-Origin"))
	}
	if h.Get("Access-Control-Allow-Headers") != "Authorization, Content-Type" {
		t.Errorf("Allow-Headers = %q", h.Get("Access-Control-Allow-Headers"))
	}
	if h.Get("Access-Control-Allow-Methods") == "" {
		t.Error("faltou Allow-Methods")
	}
}

func TestCORSRespostaNormalDaOrigemPermitida(t *testing.T) {
	rec := chamaCORS(http.MethodGet, "/health", origemFront)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, quer 200", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != origemFront {
		t.Errorf("Allow-Origin = %q", got)
	}
}

func TestCORSIgnoraOutraOrigem(t *testing.T) {
	rec := chamaCORS(http.MethodGet, "/health", "http://evil.example")
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Allow-Origin = %q, quer vazio", got)
	}
}

func TestSemCORSOrigemConfiguradaNaoAdicionaHeaders(t *testing.T) {
	rec := chamaHealth(fakePinger{})
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Allow-Origin = %q, quer vazio", got)
	}
}
