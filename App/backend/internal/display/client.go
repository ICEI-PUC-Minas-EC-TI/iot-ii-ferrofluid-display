package display

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	requestTimeout   = 2 * time.Second
	maxResponseBytes = 64 << 10
)

// HTTPClient fala com o servidor HTTP do firmware no Raspberry Pi (ADR 0007).
type HTTPClient struct {
	baseURL string
	token   string
	client  *http.Client
}

func NewHTTPClient(baseURL, token string) *HTTPClient {
	return &HTTPClient{
		baseURL: strings.TrimRight(baseURL, "/"),
		token:   token,
		client:  &http.Client{Timeout: requestTimeout},
	}
}

// Dimensions pergunta ao display o seu tamanho.
func (c *HTTPClient) Dimensions(ctx context.Context) (Dimensions, error) {
	resp, err := c.do(ctx, http.MethodGet, "/dimensions", nil)
	if err != nil {
		return Dimensions{}, err
	}
	defer drain(resp)
	if resp.StatusCode != http.StatusOK {
		return Dimensions{}, unexpected(resp)
	}
	var d struct {
		Rows    int `json:"rows"`
		Columns int `json:"columns"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, maxResponseBytes)).Decode(&d); err != nil || d.Rows <= 0 || d.Columns <= 0 {
		return Dimensions{}, fmt.Errorf("%w: resposta inválida em /dimensions", ErrUnavailable)
	}
	return Dimensions{Rows: d.Rows, Columns: d.Columns}, nil
}

// Send entrega o quadro e só retorna nil depois que o firmware o aplicou (204). A recusa do
// firmware por dimensão ou conteúdo volta como *ValidationError; o resto é ErrUnavailable.
func (c *HTTPClient) Send(ctx context.Context, f Frame) error {
	body, err := json.Marshal(f)
	if err != nil {
		return err
	}
	resp, err := c.do(ctx, http.MethodPost, "/frame", body)
	if err != nil {
		return err
	}
	defer drain(resp)
	switch resp.StatusCode {
	case http.StatusNoContent:
		return nil
	case http.StatusUnprocessableEntity:
		return refusal(resp)
	}
	return unexpected(resp)
}

// SendAnimation entrega a animação e só retorna nil quando o firmware a aceitou (204); ela então
// toca no próprio firmware. A recusa por dimensão ou conteúdo volta como *ValidationError.
func (c *HTTPClient) SendAnimation(ctx context.Context, a Animation) error {
	body, err := json.Marshal(a)
	if err != nil {
		return err
	}
	resp, err := c.do(ctx, http.MethodPost, "/animation", body)
	if err != nil {
		return err
	}
	defer drain(resp)
	switch resp.StatusCode {
	case http.StatusNoContent:
		return nil
	case http.StatusUnprocessableEntity:
		return refusal(resp)
	}
	return unexpected(resp)
}

// refusal traduz um 422 do firmware em *ValidationError; sem código conhecido vira ErrUnavailable.
func refusal(resp *http.Response) error {
	var e struct {
		Error struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	err := json.NewDecoder(io.LimitReader(resp.Body, maxResponseBytes)).Decode(&e)
	switch e.Error.Code {
	case CodeDimensionsMismatch, CodeInvalidFrame, CodeInvalidAnimation:
		if err == nil {
			return &ValidationError{Code: e.Error.Code, Message: e.Error.Message}
		}
	}
	return fmt.Errorf("%w: 422 sem código conhecido", ErrUnavailable)
}

func (c *HTTPClient) do(ctx context.Context, method, path string, body []byte) (*http.Response, error) {
	var r io.Reader
	if body != nil {
		r = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, r)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	return resp, nil
}

func unexpected(resp *http.Response) error {
	trecho, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
	return fmt.Errorf("%w: status %d: %s", ErrUnavailable, resp.StatusCode, strings.TrimSpace(string(trecho)))
}

// drain lê o resto do corpo para a conexão poder ser reaproveitada.
func drain(resp *http.Response) {
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, maxResponseBytes))
	resp.Body.Close()
}
