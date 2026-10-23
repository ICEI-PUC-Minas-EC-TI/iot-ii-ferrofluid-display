package frames

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/apierror"
	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/display"
)

const maxBodyBytes = 1 << 20

type Handler struct {
	svc    *Service
	logger *slog.Logger
}

func NewHandler(svc *Service, logger *slog.Logger) *Handler {
	return &Handler{svc: svc, logger: logger}
}

func (h *Handler) Register(g *gin.RouterGroup) {
	g.POST("/frames", h.send)
	g.GET("/frames/history", h.history)
	g.DELETE("/frames/history", h.clearHistory)
}

type historyItem struct {
	ID        uint      `json:"id"`
	Rows      int       `json:"rows"`
	Columns   int       `json:"columns"`
	Data      []int     `json:"data"`
	CreatedAt time.Time `json:"createdAt"`
}

func (h *Handler) history(c *gin.Context) {
	userID, ok := auth.UserID(c)
	if !ok {
		apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
		return
	}
	entries, err := h.svc.History(c.Request.Context(), userID)
	if err != nil {
		h.internalError(c, "falha ao ler o histórico", err)
		return
	}
	items := make([]historyItem, 0, len(entries))
	for _, e := range entries {
		items = append(items, historyItem{e.ID, e.Rows, e.Columns, e.Data, e.CreatedAt})
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *Handler) clearHistory(c *gin.Context) {
	userID, ok := auth.UserID(c)
	if !ok {
		apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
		return
	}
	if err := h.svc.ClearHistory(c.Request.Context(), userID); err != nil {
		h.internalError(c, "falha ao apagar o histórico", err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) internalError(c *gin.Context, msg string, err error) {
	h.logger.Error(msg, "error", err)
	apierror.Write(c, http.StatusInternalServerError, "internal_error", "erro interno")
}

func (h *Handler) send(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)

	userID, ok := auth.UserID(c)
	if !ok {
		apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
		return
	}

	var f display.Frame
	if err := c.ShouldBindJSON(&f); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			apierror.Write(c, http.StatusRequestEntityTooLarge, "payload_too_large", "o corpo excede 1 MiB")
			return
		}
		apierror.Write(c, http.StatusBadRequest, "invalid_json", "corpo da requisição inválido")
		return
	}

	err := h.svc.Send(c.Request.Context(), userID, f)
	var ve *display.ValidationError
	switch {
	case err == nil:
		c.Status(http.StatusNoContent)
	case errors.As(err, &ve):
		apierror.Write(c, http.StatusUnprocessableEntity, ve.Code, ve.Message)
	default:
		h.logger.Error("falha ao enviar quadro ao display", "error", err)
		apierror.Write(c, http.StatusBadGateway, "display_unavailable", "o display não respondeu")
	}
}
