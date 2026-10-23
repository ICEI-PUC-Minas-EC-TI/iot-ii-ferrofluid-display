package display

import (
	"context"
	"log/slog"
)

type logSink struct{ logger *slog.Logger }

// NewLogSink devolve um Sink falso que só registra o envio, até o protocolo do firmware existir.
func NewLogSink(logger *slog.Logger) Sink { return logSink{logger} }

func (s logSink) Send(_ context.Context, f Frame) error {
	ligados := 0
	for _, v := range f.Data {
		ligados += v
	}
	s.logger.Info("display (fake): quadro recebido", "rows", f.Rows, "columns", f.Columns, "ligados", ligados)
	return nil
}
