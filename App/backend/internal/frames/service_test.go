package frames

import (
	"context"
	"errors"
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

func TestSendRepassaQuadroValido(t *testing.T) {
	sink := &fakeSink{}
	svc := NewService(sink, dims)
	fr := display.Frame{Rows: 1, Columns: 2, Data: []int{1, 0}}
	if err := svc.Send(context.Background(), fr); err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if len(sink.recebido) != 1 {
		t.Fatalf("sink recebeu %d quadros, quer 1", len(sink.recebido))
	}
}

func TestSendNaoChamaSinkComQuadroInvalido(t *testing.T) {
	sink := &fakeSink{}
	svc := NewService(sink, dims)
	err := svc.Send(context.Background(), display.Frame{Rows: 1, Columns: 2, Data: []int{5, 0}})
	var ve *display.ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("err = %v, quer ValidationError", err)
	}
	if len(sink.recebido) != 0 {
		t.Errorf("sink não deveria ser chamado")
	}
}

func TestSendPropagaErroDoSink(t *testing.T) {
	boom := errors.New("falha no display")
	svc := NewService(&fakeSink{err: boom}, dims)
	err := svc.Send(context.Background(), display.Frame{Rows: 1, Columns: 2, Data: []int{1, 0}})
	if !errors.Is(err, boom) {
		t.Errorf("err = %v, quer %v", err, boom)
	}
}

func TestSendSerializaEnviosConcorrentes(t *testing.T) {
	sink := &fakeSink{}
	svc := NewService(sink, dims)
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = svc.Send(context.Background(), display.Frame{Rows: 1, Columns: 2, Data: []int{1, 1}})
		}()
	}
	wg.Wait()
	if got := sink.maxUso.Load(); got != 1 {
		t.Errorf("envios simultâneos ao sink = %d, quer 1", got)
	}
}
