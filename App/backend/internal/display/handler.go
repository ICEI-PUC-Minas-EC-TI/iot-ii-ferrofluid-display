package display

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/apierror"
)

// DimensionsSource informa as dimensões do display (satisfeita por *HTTPClient).
type DimensionsSource interface {
	Dimensions(ctx context.Context) (Dimensions, error)
}

type Handler struct {
	src    DimensionsSource
	logger *slog.Logger
}

type dimensionsResponse struct {
	Rows    int `json:"rows"`
	Columns int `json:"columns"`
}

func NewHandler(src DimensionsSource, logger *slog.Logger) *Handler {
	return &Handler{src: src, logger: logger}
}

// Register expõe GET /display, que pergunta as dimensões ao display na hora, sem cache.
func (h *Handler) Register(g *gin.RouterGroup) {
	g.GET("/display", func(c *gin.Context) {
		d, err := h.src.Dimensions(c.Request.Context())
		if err != nil {
			h.logger.Error("falha ao consultar as dimensões do display", "error", err)
			apierror.Write(c, http.StatusBadGateway, "display_unavailable", "o display não respondeu")
			return
		}
		c.JSON(http.StatusOK, dimensionsResponse{d.Rows, d.Columns})
	})
}
