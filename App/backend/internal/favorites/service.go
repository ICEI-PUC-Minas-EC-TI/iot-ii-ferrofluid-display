package favorites

import (
	"context"
	"strings"
	"unicode/utf8"

	"ferrofluid-display/backend/internal/display"
)

const maxNameChars = 50

// Sender entrega um quadro ao display em nome de um usuário (satisfeita por *frames.Service).
type Sender interface {
	Send(ctx context.Context, userID uint, f display.Frame) error
}

type Service struct {
	repo   Repository
	sender Sender
}

func NewService(repo Repository, sender Sender) *Service {
	return &Service{repo: repo, sender: sender}
}

// Create exige nome de 1 a 50 caracteres e um quadro bem formado. Não consulta o display: salvar
// não depende dele estar ligado, e a dimensão é conferida no envio (ADR 0007).
func (s *Service) Create(ctx context.Context, userID uint, name string, f display.Frame) (Favorite, error) {
	name = strings.TrimSpace(name)
	if n := utf8.RuneCountInString(name); n < 1 || n > maxNameChars {
		return Favorite{}, &ValidationError{"invalid_name", "o nome deve ter de 1 a 50 caracteres"}
	}
	if err := f.Validate(); err != nil {
		return Favorite{}, err
	}
	return s.repo.Create(ctx, userID, name, f)
}

func (s *Service) List(ctx context.Context, userID uint) ([]Favorite, error) {
	return s.repo.List(ctx, userID)
}

func (s *Service) Delete(ctx context.Context, userID, id uint) error {
	return s.repo.Delete(ctx, userID, id)
}

// Send envia o favorito ao display pelo mesmo caminho de um quadro novo: o display confere as
// dimensões (favorito de outro tamanho é recusado, mas continua salvo) e o envio entra no histórico.
func (s *Service) Send(ctx context.Context, userID, id uint) error {
	fav, err := s.repo.Get(ctx, userID, id)
	if err != nil {
		return err
	}
	return s.sender.Send(ctx, userID, display.Frame{Rows: fav.Rows, Columns: fav.Columns, Data: fav.Data})
}
