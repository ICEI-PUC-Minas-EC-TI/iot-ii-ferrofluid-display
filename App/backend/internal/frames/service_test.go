package frames

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"ferrofluid-display/backend/internal/display"
)

var dims = display.Dimensions{Rows: 1, Columns: 2}

type fakeSink struct {
	mu       sync.Mutex
	recebido []display.Frame
	err      error
	emUso    atomic.Int32
	maxUso   atomic.Int32
}

func (f *fakeSink) Send(_ context.Context, fr display.Frame) error {
	n := f.emUso.Add(1)
	for {
		m := f.maxUso.Load()
		if n <= m || f.maxUso.CompareAndSwap(m, n) {
			break
		}
	}
	time.Sleep(2 * time.Millisecond)
	f.emUso.Add(-1)
	f.mu.Lock()
	defer f.mu.Unlock()
	f.recebido = append(f.recebido, fr)
	return f.err
}

// memHistory é um HistoryRepository em memória (o corte em 10 é testado na integração).
type memHistory struct {
	mu      sync.Mutex
	entries map[uint][]HistoryEntry
	next    uint
	addErr  error
}

func newMemHistory() *memHistory { return &memHistory{entries: map[uint][]HistoryEntry{}} }

func (m *memHistory) Add(_ context.Context, userID uint, f display.Frame) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.addErr != nil {
		return m.addErr
	}
	m.next++
	m.entries[userID] = append([]HistoryEntry{{ID: m.next, UserID: userID, Rows: f.Rows, Columns: f.Columns, Data: f.Data}}, m.entries[userID]...)
	return nil
}

func (m *memHistory) List(_ context.Context, userID uint) ([]HistoryEntry, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return append([]HistoryEntry(nil), m.entries[userID]...), nil
}

func (m *memHistory) Clear(_ context.Context, userID uint) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.entries, userID)
	return nil
}

func novoService(sink display.Sink, hist HistoryRepository) *Service {
	return NewService(sink, dims, hist, slog.New(slog.NewJSONHandler(io.Discard, nil)))
}

func quadroValido() display.Frame { return display.Frame{Rows: 1, Columns: 2, Data: []int{1, 0}} }

func TestSendRepassaQuadroValidoEGravaHistorico(t *testing.T) {
	sink, hist := &fakeSink{}, newMemHistory()
	svc := novoService(sink, hist)
	if err := svc.Send(context.Background(), 7, quadroValido()); err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if len(sink.recebido) != 1 {
		t.Fatalf("sink recebeu %d quadros, quer 1", len(sink.recebido))
	}
	got, _ := svc.History(context.Background(), 7)
	if len(got) != 1 || got[0].Rows != 1 || got[0].Columns != 2 {
		t.Errorf("histórico = %+v", got)
	}
}

func TestSendNaoGravaComQuadroInvalido(t *testing.T) {
	sink, hist := &fakeSink{}, newMemHistory()
	svc := novoService(sink, hist)
	err := svc.Send(context.Background(), 7, display.Frame{Rows: 1, Columns: 2, Data: []int{5, 0}})
	var ve *display.ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("err = %v, quer ValidationError", err)
	}
	if len(sink.recebido) != 0 {
		t.Errorf("sink não deveria ser chamado")
	}
	if got, _ := svc.History(context.Background(), 7); len(got) != 0 {
		t.Errorf("histórico deveria estar vazio: %+v", got)
	}
}

func TestSendNaoGravaQuandoDisplayFalha(t *testing.T) {
	boom := errors.New("falha no display")
	svc := novoService(&fakeSink{err: boom}, newMemHistory())
	err := svc.Send(context.Background(), 7, quadroValido())
	if !errors.Is(err, boom) {
		t.Errorf("err = %v, quer %v", err, boom)
	}
	if got, _ := svc.History(context.Background(), 7); len(got) != 0 {
		t.Errorf("histórico deveria estar vazio: %+v", got)
	}
}

func TestSendNaoFalhaQuandoHistoricoFalha(t *testing.T) {
	hist := newMemHistory()
	hist.addErr = errors.New("mysql fora do ar")
	sink := &fakeSink{}
	svc := novoService(sink, hist)
	if err := svc.Send(context.Background(), 7, quadroValido()); err != nil {
		t.Errorf("o envio deveria ter dado certo: %v", err)
	}
	if len(sink.recebido) != 1 {
		t.Errorf("o display deveria ter recebido o quadro")
	}
}

func TestHistoricoEClearSaoPorUsuario(t *testing.T) {
	svc := novoService(&fakeSink{}, newMemHistory())
	ctx := context.Background()
	_ = svc.Send(ctx, 1, quadroValido())
	_ = svc.Send(ctx, 2, quadroValido())
	_ = svc.Send(ctx, 2, quadroValido())

	if err := svc.ClearHistory(ctx, 2); err != nil {
		t.Fatal(err)
	}
	if got, _ := svc.History(ctx, 2); len(got) != 0 {
		t.Errorf("usuário 2 deveria ter histórico vazio: %+v", got)
	}
	if got, _ := svc.History(ctx, 1); len(got) != 1 {
		t.Errorf("usuário 1 deveria manter 1 item: %+v", got)
	}
}

func TestSendSerializaEnviosConcorrentes(t *testing.T) {
	sink := &fakeSink{}
	svc := novoService(sink, newMemHistory())
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = svc.Send(context.Background(), 1, display.Frame{Rows: 1, Columns: 2, Data: []int{1, 1}})
		}()
	}
	wg.Wait()
	if got := sink.maxUso.Load(); got != 1 {
		t.Errorf("envios simultâneos ao sink = %d, quer 1", got)
	}
}
