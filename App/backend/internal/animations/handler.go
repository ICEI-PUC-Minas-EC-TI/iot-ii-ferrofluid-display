package animations

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/apierror"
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
	g.POST("/animations", h.send)
}

func (h *Handler) send(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)

	var a display.Animation
	if err := c.ShouldBindJSON(&a); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			apierror.Write(c, http.StatusRequestEntityTooLarge, "payload_too_large", "o corpo excede 1 MiB")
			return
		}
		apierror.Write(c, http.StatusBadRequest, "invalid_json", "corpo da requisição inválido")
		return
	}

	err := h.svc.Send(c.Request.Context(), a)
	var ve *display.ValidationError
	switch {
	case err == nil:
		c.Status(http.StatusNoContent)
	case errors.As(err, &ve):
		apierror.Write(c, http.StatusUnprocessableEntity, ve.Code, ve.Message)
	default:
		h.logger.Error("falha ao enviar animação ao display", "error", err)
		apierror.Write(c, http.StatusBadGateway, "display_unavailable", "o display não respondeu")
	}
}
