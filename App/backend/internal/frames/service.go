// Package frames valida, envia e registra no histórico os quadros enviados ao display.
package frames

import (
	"context"
	"log/slog"
	"sync"

	"ferrofluid-display/backend/internal/display"
)

type Service struct {
	sink    display.Sink
	dims    display.Dimensions
	history HistoryRepository
	logger  *slog.Logger
	mu      sync.Mutex
}

func NewService(sink display.Sink, dims display.Dimensions, history HistoryRepository, logger *slog.Logger) *Service {
	return &Service{sink: sink, dims: dims, history: history, logger: logger}
}

// Send valida o quadro e o entrega ao display. Há um só display físico, então os envios
// são serializados e o último a chegar vence. Só um envio aceito entra no histórico, e uma
// falha ao gravá-lo é registrada no log sem desfazer o envio.
func (s *Service) Send(ctx context.Context, userID uint, f display.Frame) error {
	if err := f.Validate(s.dims); err != nil {
		return err
	}
	s.mu.Lock()
	err := s.sink.Send(ctx, f)
	s.mu.Unlock()
	if err != nil {
		return err
	}
	if err := s.history.Add(ctx, userID, f); err != nil {
		s.logger.Error("falha ao gravar o histórico", "user_id", userID, "error", err)
	}
	return nil
}

func (s *Service) History(ctx context.Context, userID uint) ([]HistoryEntry, error) {
	return s.history.List(ctx, userID)
}

func (s *Service) ClearHistory(ctx context.Context, userID uint) error {
	return s.history.Clear(ctx, userID)
}
