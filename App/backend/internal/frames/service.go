// Package frames valida e envia quadros ao display.
package frames

import (
	"context"
	"sync"

	"ferrofluid-display/backend/internal/display"
)

type Service struct {
	sink display.Sink
	dims display.Dimensions
	mu   sync.Mutex
}

func NewService(sink display.Sink, dims display.Dimensions) *Service {
	return &Service{sink: sink, dims: dims}
}

// Send valida o quadro e o entrega ao display. Há um só display físico, então os envios
// são serializados e o último a chegar vence.
func (s *Service) Send(ctx context.Context, f display.Frame) error {
	if err := f.Validate(s.dims); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.sink.Send(ctx, f)
}
