package httpapi

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
)

type fakePinger struct{ err error }

func (f fakePinger) PingContext(context.Context) error { return f.err }

func chamaHealth(p Pinger) *httptest.ResponseRecorder {
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	rec := httptest.NewRecorder()
	NewRouter(logger, p, nil, Routes{}).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	return rec
}

func TestHealthOk(t *testing.T) {
	rec := chamaHealth(fakePinger{})
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, quer 200", rec.Code)
	}
	if got := rec.Body.String(); got != `{"status":"ok"}` {
		t.Errorf("corpo = %s", got)
	}
}

func TestHealthIndisponivelNaoVazaErro(t *testing.T) {
	rec := chamaHealth(fakePinger{err: errors.New("dial tcp mysql:3306: segredo")})
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, quer 503", rec.Code)
	}
	if got := rec.Body.String(); got != `{"status":"unavailable"}` {
		t.Errorf("corpo = %s", got)
	}
}
