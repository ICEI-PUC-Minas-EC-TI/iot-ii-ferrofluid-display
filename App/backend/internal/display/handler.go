package display

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type Handler struct{ dims Dimensions }

type dimensionsResponse struct {
	Rows    int `json:"rows"`
	Columns int `json:"columns"`
}

func NewHandler(dims Dimensions) *Handler { return &Handler{dims} }

func (h *Handler) Register(g *gin.RouterGroup) {
	g.GET("/display", func(c *gin.Context) {
		c.JSON(http.StatusOK, dimensionsResponse{h.dims.Rows, h.dims.Columns})
	})
}
