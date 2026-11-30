package favorites

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"

	"ferrofluid-display/backend/internal/display"
)

type memRepo struct {
	mu    sync.Mutex
	items []Favorite
	next  uint
}

func (m *memRepo) Create(_ context.Context, userID uint, name string, f display.Frame) (Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.next++
	fav := Favorite{ID: m.next, UserID: userID, Name: name, Rows: f.Rows, Columns: f.Columns, Data: f.Data}
	m.items = append([]Favorite{fav}, m.items...)
	return fav, nil
}

func (m *memRepo) List(_ context.Context, userID uint) ([]Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Favorite
	for _, f := range m.items {
		if f.UserID == userID {
			out = append(out, f)
		}
	}
	return out, nil
}

func (m *memRepo) Get(_ context.Context, userID, id uint) (Favorite, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, f := range m.items {
		if f.ID == id && f.UserID == userID {
			return f, nil
		}
	}
	return Favorite{}, ErrNotFound
}

func (m *memRepo) Delete(_ context.Context, userID, id uint) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for i, f := range m.items {
		if f.ID == id && f.UserID == userID {
			m.items = append(m.items[:i], m.items[i+1:]...)
			return nil
		}
	}
	return ErrNotFound
}

type sent struct {
	userID uint
	frame  display.Frame
}

type fakeSender struct {
	calls []sent
	err   error
}

func (s *fakeSender) Send(_ context.Context, userID uint, f display.Frame) error {
	s.calls = append(s.calls, sent{userID, f})
	return s.err
}

func novo() (*Service, *memRepo, *fakeSender) {
	repo, sender := &memRepo{}, &fakeSender{}
	return NewService(repo, sender), repo, sender
}

func quadro() display.Frame { return display.Frame{Rows: 1, Columns: 2, Data: []int{1, 0}} }

func TestCreateApanhaNome(t *testing.T) {
	svc, _, _ := novo()
	fav, err := svc.Create(context.Background(), 1, "  Coração  ", quadro())
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if fav.Name != "Coração" || fav.UserID != 1 {
		t.Errorf("favorito = %+v", fav)
	}
}

func TestCreateValidaNome(t *testing.T) {
	for _, nome := range []string{"", "   ", strings.Repeat("a", 51)} {
		svc, repo, _ := novo()
		_, err := svc.Create(context.Background(), 1, nome, quadro())
		var ve *ValidationError
		if !errors.As(err, &ve) || ve.Code != "invalid_name" {
			t.Errorf("nome %q: err = %v, quer invalid_name", nome, err)
		}
		if len(repo.items) != 0 {
			t.Errorf("nome %q: nada deveria ser gravado", nome)
		}
	}
	svc, _, _ := novo()
	if _, err := svc.Create(context.Background(), 1, strings.Repeat("ã", 50), quadro()); err != nil {
		t.Errorf("50 caracteres (multibyte) deveria passar: %v", err)
	}
}

func TestCreateValidaQuadro(t *testing.T) {
	casos := map[string]struct {
		f    display.Frame
		code string
	}{
		"tamanho incoerente": {display.Frame{Rows: 2, Columns: 2, Data: []int{0, 0}}, display.CodeInvalidFrame},
		"valor inválido":     {display.Frame{Rows: 1, Columns: 2, Data: []int{0, 3}}, display.CodeInvalidFrame},
	}
	for nome, c := range casos {
		t.Run(nome, func(t *testing.T) {
			svc, repo, _ := novo()
			_, err := svc.Create(context.Background(), 1, "x", c.f)
			var ve *display.ValidationError
			if !errors.As(err, &ve) || ve.Code != c.code {
				t.Fatalf("err = %v, quer %s", err, c.code)
			}
			if len(repo.items) != 0 {
				t.Error("nada deveria ser gravado")
			}
		})
	}
}

func TestCreateNaoConfereDimensao(t *testing.T) {
	svc, repo, sender := novo()
	if _, err := svc.Create(context.Background(), 1, "grande", display.Frame{Rows: 2, Columns: 2, Data: []int{0, 1, 1, 0}}); err != nil {
		t.Fatalf("salvar não deveria depender do display: %v", err)
	}
	if len(repo.items) != 1 || len(sender.calls) != 0 {
		t.Errorf("itens = %d, envios = %d", len(repo.items), len(sender.calls))
	}
}

func TestSendEnviaOFavoritoDoUsuario(t *testing.T) {
	svc, _, sender := novo()
	fav, _ := svc.Create(context.Background(), 5, "meu", quadro())
	if err := svc.Send(context.Background(), 5, fav.ID); err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if len(sender.calls) != 1 || sender.calls[0].userID != 5 || sender.calls[0].frame.Data[0] != 1 {
		t.Errorf("chamadas = %+v", sender.calls)
	}
}

func TestSendDeFavoritoAlheioOuInexistenteDaNotFound(t *testing.T) {
	svc, _, sender := novo()
	fav, _ := svc.Create(context.Background(), 1, "do 1", quadro())
	for _, c := range []struct{ user, id uint }{{2, fav.ID}, {1, 999}} {
		if err := svc.Send(context.Background(), c.user, c.id); !errors.Is(err, ErrNotFound) {
			t.Errorf("user=%d id=%d: err = %v, quer ErrNotFound", c.user, c.id, err)
		}
	}
	if len(sender.calls) != 0 {
		t.Error("o display não deveria ser chamado")
	}
}

func TestSendPropagaErroDoSender(t *testing.T) {
	svc, _, sender := novo()
	fav, _ := svc.Create(context.Background(), 1, "x", quadro())
	boom := errors.New("display fora")
	sender.err = boom
	if err := svc.Send(context.Background(), 1, fav.ID); !errors.Is(err, boom) {
		t.Errorf("err = %v, quer %v", err, boom)
	}
}

func TestDeleteSoApagaOProprio(t *testing.T) {
	svc, _, _ := novo()
	fav, _ := svc.Create(context.Background(), 1, "x", quadro())
	if err := svc.Delete(context.Background(), 2, fav.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("alheio: err = %v, quer ErrNotFound", err)
	}
	if err := svc.Delete(context.Background(), 1, fav.ID); err != nil {
		t.Errorf("próprio: %v", err)
	}
	if err := svc.Delete(context.Background(), 1, fav.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("repetido: err = %v, quer ErrNotFound", err)
	}
}
