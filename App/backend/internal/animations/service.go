// Package animations valida e envia ao display as animações de quadros. Animações não entram no histórico.
package animations

import (
	"context"
	"log/slog"
	"sync"

	"ferrofluid-display/backend/internal/display"
)

type Service struct {
	sink   display.AnimationSink
	logger *slog.Logger
	mu     sync.Mutex
}

func NewService(sink display.AnimationSink, logger *slog.Logger) *Service {
	return &Service{sink: sink, logger: logger}
}

// Send valida a forma e os limites da animação e a entrega ao display, que confere as dimensões.
// Há um só display físico, então os envios são serializados e o último a chegar vence.
func (s *Service) Send(ctx context.Context, a display.Animation) error {
	if err := a.Validate(); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.sink.SendAnimation(ctx, a)
}
