package httpapi_test

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/display"
	"ferrofluid-display/backend/internal/favorites"
	"ferrofluid-display/backend/internal/frames"
	"ferrofluid-display/backend/internal/httpapi"
)

type memFavorites struct {
	mu    sync.Mutex
	items []favorites.Favorite
	next  uint
}

func (m *memFavorites) Create(_ context.Context, userID uint, name string, f display.Frame) (favorites.Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, o := range m.items {
		if o.UserID == userID {
			n++
		}
	}
	if n >= favorites.FavoritesLimit {
		return favorites.Favorite{}, favorites.ErrLimitReached
	}
	m.next++
	fav := favorites.Favorite{ID: m.next, UserID: userID, Name: name, Rows: f.Rows, Columns: f.Columns, Data: f.Data,
		CreatedAt: time.Date(2026, 10, 23, 12, 0, 0, 0, time.UTC)}
	m.items = append([]favorites.Favorite{fav}, m.items...)
	return fav, nil
}

func (m *memFavorites) List(_ context.Context, userID uint) ([]favorites.Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []favorites.Favorite
	for _, f := range m.items {
		if f.UserID == userID {
			out = append(out, f)
		}
	}
	return out, nil
}

func (m *memFavorites) Get(_ context.Context, userID, id uint) (favorites.Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, f := range m.items {
		if f.ID == id && f.UserID == userID {
			return f, nil
		}
	}
	return favorites.Favorite{}, favorites.ErrNotFound
}

func (m *memFavorites) Delete(_ context.Context, userID, id uint) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for i, f := range m.items {
		if f.ID == id && f.UserID == userID {
			m.items = append(m.items[:i], m.items[i+1:]...)
			return nil
		}
	}
	return favorites.ErrNotFound
}

func ambienteComFavoritos(sink *sinkFalso, dims display.Dimensions) ambiente {
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	tokens := auth.NewTokens([]byte("segredo-de-teste-com-32-caracteres!"))
	hist := &memHistory{entries: map[uint][]frames.HistoryEntry{}}
	framesSvc := frames.NewService(sink, dims, hist, logger)
	favSvc := favorites.NewService(&memFavorites{}, framesSvc, dims)
	r := httpapi.NewRouter(logger, okPinger{}, auth.Require(tokens, time.Now), httpapi.Routes{
		Protected: []httpapi.Registrar{
			display.NewHandler(dims), frames.NewHandler(framesSvc, logger), favorites.NewHandler(favSvc, logger),
		},
	})
	return ambiente{r, tokens}
}

const corpoFav = `{"name":"Coração","rows":2,"columns":3,"data":[0,1,0,1,1,0]}`

func TestFavoritosExigemToken(t *testing.T) {
	a := ambienteComFavoritos(&sinkFalso{}, display.Dimensions{Rows: 2, Columns: 3})
	for _, rota := range []struct{ method, path string }{
		{http.MethodPost, "/api/v1/favorites"},
		{http.MethodGet, "/api/v1/favorites"},
		{http.MethodDelete, "/api/v1/favorites/1"},
		{http.MethodPost, "/api/v1/favorites/1/send"},
	} {
		if rec := a.chama(0, rota.method, rota.path, ""); rec.Code != http.StatusUnauthorized {
			t.Errorf("%s %s: status = %d, quer 401", rota.method, rota.path, rec.Code)
		}
	}
}

func TestCriarEListarFavoritos(t *testing.T) {
	a := ambienteComFavoritos(&sinkFalso{}, display.Dimensions{Rows: 2, Columns: 3})

	rec := a.chama(1, http.MethodPost, "/api/v1/favorites", corpoFav)
	want := `{"id":1,"name":"Coração","rows":2,"columns":3,"data":[0,1,0,1,1,0],"createdAt":"2026-10-23T12:00:00Z"}`
	if rec.Code != 201 || rec.Body.String() != want {
		t.Fatalf("criar: status=%d corpo=%s", rec.Code, rec.Body)
	}
	a.chama(1, http.MethodPost, "/api/v1/favorites", `{"name":"Segundo","rows":2,"columns":3,"data":[0,0,0,0,0,0]}`)
	a.chama(2, http.MethodPost, "/api/v1/favorites", corpoFav)

	rec = a.chama(1, http.MethodGet, "/api/v1/favorites", "")
	if rec.Code != 200 || !strings.HasPrefix(rec.Body.String(), `{"items":[{"id":2,"name":"Segundo"`) || strings.Count(rec.Body.String(), `"id"`) != 2 {
		t.Errorf("listar usuário 1: status=%d corpo=%s", rec.Code, rec.Body)
	}
	if rec := a.chama(3, http.MethodGet, "/api/v1/favorites", ""); rec.Body.String() != `{"items":[]}` {
		t.Errorf("vazio: %s", rec.Body)
	}
}

func TestCriarFavoritoErros(t *testing.T) {
	casos := []struct {
		nome, body string
		status     int
		code       string
	}{
		{"json malformado", `{"name":`, 400, "invalid_json"},
		{"nome vazio", `{"name":" ","rows":2,"columns":3,"data":[0,0,0,0,0,0]}`, 422, "invalid_name"},
		{"nome longo", `{"name":"` + strings.Repeat("a", 51) + `","rows":2,"columns":3,"data":[0,0,0,0,0,0]}`, 422, "invalid_name"},
		{"dimensão diferente", `{"name":"x","rows":3,"columns":3,"data":[0,0,0,0,0,0,0,0,0]}`, 422, "dimensions_mismatch"},
		{"valor inválido", `{"name":"x","rows":2,"columns":3,"data":[0,0,0,0,0,9]}`, 422, "invalid_frame"},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			a := ambienteComFavoritos(&sinkFalso{}, display.Dimensions{Rows: 2, Columns: 3})
			rec := a.chama(1, http.MethodPost, "/api/v1/favorites", c.body)
			if rec.Code != c.status || !strings.Contains(rec.Body.String(), `"code":"`+c.code+`"`) {
				t.Errorf("status=%d corpo=%s", rec.Code, rec.Body)
			}
		})
	}
}

func TestLimiteDeFavoritos(t *testing.T) {
	a := ambienteComFavoritos(&sinkFalso{}, display.Dimensions{Rows: 2, Columns: 3})
	for i := 0; i < favorites.FavoritesLimit; i++ {
		if rec := a.chama(1, http.MethodPost, "/api/v1/favorites", corpoFav); rec.Code != 201 {
			t.Fatalf("favorito %d: status = %d", i+1, rec.Code)
		}
	}
	rec := a.chama(1, http.MethodPost, "/api/v1/favorites", corpoFav)
	if rec.Code != 409 || !strings.Contains(rec.Body.String(), `"favorite_limit_reached"`) {
		t.Errorf("51º: status=%d corpo=%s", rec.Code, rec.Body)
	}
	if rec := a.chama(2, http.MethodPost, "/api/v1/favorites", corpoFav); rec.Code != 201 {
		t.Errorf("outro usuário não deveria ser afetado: status = %d", rec.Code)
	}
}

func TestEnviarFavoritoVaiParaODisplayEParaOHistorico(t *testing.T) {
	sink := &sinkFalso{}
	a := ambienteComFavoritos(sink, display.Dimensions{Rows: 2, Columns: 3})
	a.chama(1, http.MethodPost, "/api/v1/favorites", corpoFav)

	if rec := a.chama(1, http.MethodPost, "/api/v1/favorites/1/send", ""); rec.Code != 204 {
		t.Fatalf("status = %d (%s)", rec.Code, rec.Body)
	}
	if len(sink.recebido) != 1 || sink.recebido[0].Data[1] != 1 {
		t.Errorf("display recebeu %+v", sink.recebido)
	}
	if rec := a.chama(1, http.MethodGet, "/api/v1/frames/history", ""); strings.Count(rec.Body.String(), `"id"`) != 1 {
		t.Errorf("histórico deveria ter o envio: %s", rec.Body)
	}
}

func TestEnviarFavoritoComDimensaoAntiga(t *testing.T) {
	sink := &sinkFalso{}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	tokens := auth.NewTokens([]byte("segredo-de-teste-com-32-caracteres!"))
	repo := &memFavorites{}
	antigas := display.Dimensions{Rows: 2, Columns: 3}
	atuais := display.Dimensions{Rows: 4, Columns: 4}
	// favorito criado quando o display ainda era 2x3
	_, _ = repo.Create(context.Background(), 1, "antigo", display.Frame{Rows: antigas.Rows, Columns: antigas.Columns, Data: []int{0, 1, 0, 1, 1, 0}})

	framesSvc := frames.NewService(sink, atuais, &memHistory{entries: map[uint][]frames.HistoryEntry{}}, logger)
	r := httpapi.NewRouter(logger, okPinger{}, auth.Require(tokens, time.Now), httpapi.Routes{
		Protected: []httpapi.Registrar{favorites.NewHandler(favorites.NewService(repo, framesSvc, atuais), logger)},
	})
	a := ambiente{r, tokens}

	rec := a.chama(1, http.MethodPost, "/api/v1/favorites/1/send", "")
	if rec.Code != 422 || !strings.Contains(rec.Body.String(), `"dimensions_mismatch"`) {
		t.Errorf("status=%d corpo=%s", rec.Code, rec.Body)
	}
	if len(sink.recebido) != 0 {
		t.Error("o display não deveria receber nada")
	}
	if rec := a.chama(1, http.MethodGet, "/api/v1/favorites", ""); !strings.Contains(rec.Body.String(), `"antigo"`) {
		t.Errorf("o favorito antigo deveria continuar salvo: %s", rec.Body)
	}
}

func TestFavoritoAlheioOuInexistente(t *testing.T) {
	a := ambienteComFavoritos(&sinkFalso{}, display.Dimensions{Rows: 2, Columns: 3})
	a.chama(1, http.MethodPost, "/api/v1/favorites", corpoFav)

	for _, rota := range []struct {
		user         uint
		method, path string
	}{
		{2, http.MethodDelete, "/api/v1/favorites/1"},
		{2, http.MethodPost, "/api/v1/favorites/1/send"},
		{1, http.MethodDelete, "/api/v1/favorites/999"},
		{1, http.MethodPost, "/api/v1/favorites/999/send"},
		{1, http.MethodDelete, "/api/v1/favorites/abc"},
		{1, http.MethodPost, "/api/v1/favorites/abc/send"},
	} {
		rec := a.chama(rota.user, rota.method, rota.path, "")
		if rec.Code != 404 || !strings.Contains(rec.Body.String(), `"favorite_not_found"`) {
			t.Errorf("user %d %s %s: status=%d corpo=%s", rota.user, rota.method, rota.path, rec.Code, rec.Body)
		}
	}
	if rec := a.chama(1, http.MethodDelete, "/api/v1/favorites/1", ""); rec.Code != 204 {
		t.Errorf("delete do dono: status = %d", rec.Code)
	}
	if rec := a.chama(1, http.MethodDelete, "/api/v1/favorites/1", ""); rec.Code != 404 {
		t.Errorf("delete repetido: status = %d, quer 404", rec.Code)
	}
}
