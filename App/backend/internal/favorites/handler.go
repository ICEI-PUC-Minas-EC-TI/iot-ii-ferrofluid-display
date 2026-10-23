package favorites

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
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
	g.POST("/favorites", h.create)
	g.GET("/favorites", h.list)
	g.DELETE("/favorites/:id", h.remove)
	g.POST("/favorites/:id/send", h.send)
}

type createRequest struct {
	Name    string `json:"name"`
	Rows    int    `json:"rows"`
	Columns int    `json:"columns"`
	Data    []int  `json:"data"`
}

type favoriteItem struct {
	ID        uint      `json:"id"`
	Name      string    `json:"name"`
	Rows      int       `json:"rows"`
	Columns   int       `json:"columns"`
	Data      []int     `json:"data"`
	CreatedAt time.Time `json:"createdAt"`
}

func toItem(f Favorite) favoriteItem {
	return favoriteItem{f.ID, f.Name, f.Rows, f.Columns, f.Data, f.CreatedAt}
}

func userID(c *gin.Context) (uint, bool) {
	id, ok := auth.UserID(c)
	if !ok {
		apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
	}
	return id, ok
}

// favoriteID lê :id; um id que não é número não existe, então vira 404 como qualquer outro.
func favoriteID(c *gin.Context) (uint, bool) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		notFound(c)
		return 0, false
	}
	return uint(id), true
}

func notFound(c *gin.Context) {
	apierror.Write(c, http.StatusNotFound, "favorite_not_found", "favorito não encontrado")
}

func (h *Handler) internalError(c *gin.Context, msg string, err error) {
	h.logger.Error(msg, "error", err)
	apierror.Write(c, http.StatusInternalServerError, "internal_error", "erro interno")
}

func (h *Handler) create(c *gin.Context) {
	uid, ok := userID(c)
	if !ok {
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
	var req createRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			apierror.Write(c, http.StatusRequestEntityTooLarge, "payload_too_large", "o corpo excede 1 MiB")
			return
		}
		apierror.Write(c, http.StatusBadRequest, "invalid_json", "corpo da requisição inválido")
		return
	}

	fav, err := h.svc.Create(c.Request.Context(), uid, req.Name, display.Frame{Rows: req.Rows, Columns: req.Columns, Data: req.Data})
	var nameErr *ValidationError
	var frameErr *display.ValidationError
	switch {
	case err == nil:
		c.JSON(http.StatusCreated, toItem(fav))
	case errors.As(err, &nameErr):
		apierror.Write(c, http.StatusUnprocessableEntity, nameErr.Code, nameErr.Message)
	case errors.As(err, &frameErr):
		apierror.Write(c, http.StatusUnprocessableEntity, frameErr.Code, frameErr.Message)
	case errors.Is(err, ErrLimitReached):
		apierror.Write(c, http.StatusConflict, "favorite_limit_reached", "limite de 50 favoritos atingido")
	default:
		h.internalError(c, "falha ao criar favorito", err)
	}
}

func (h *Handler) list(c *gin.Context) {
	uid, ok := userID(c)
	if !ok {
		return
	}
	favs, err := h.svc.List(c.Request.Context(), uid)
	if err != nil {
		h.internalError(c, "falha ao listar favoritos", err)
		return
	}
	items := make([]favoriteItem, 0, len(favs))
	for _, f := range favs {
		items = append(items, toItem(f))
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *Handler) remove(c *gin.Context) {
	uid, ok := userID(c)
	if !ok {
		return
	}
	id, ok := favoriteID(c)
	if !ok {
		return
	}
	switch err := h.svc.Delete(c.Request.Context(), uid, id); {
	case err == nil:
		c.Status(http.StatusNoContent)
	case errors.Is(err, ErrNotFound):
		notFound(c)
	default:
		h.internalError(c, "falha ao apagar favorito", err)
	}
}

func (h *Handler) send(c *gin.Context) {
	uid, ok := userID(c)
	if !ok {
		return
	}
	id, ok := favoriteID(c)
	if !ok {
		return
	}
	err := h.svc.Send(c.Request.Context(), uid, id)
	var frameErr *display.ValidationError
	switch {
	case err == nil:
		c.Status(http.StatusNoContent)
	case errors.Is(err, ErrNotFound):
		notFound(c)
	case errors.As(err, &frameErr):
		apierror.Write(c, http.StatusUnprocessableEntity, frameErr.Code, frameErr.Message)
	default:
		h.logger.Error("falha ao enviar favorito ao display", "error", err)
		apierror.Write(c, http.StatusBadGateway, "display_unavailable", "o display não respondeu")
	}
}
