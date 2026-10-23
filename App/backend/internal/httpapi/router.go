// Package httpapi monta o roteador Gin e seus middlewares.
package httpapi

import (
	"log/slog"
	"time"

	"github.com/gin-gonic/gin"
)

// Registrar registra as rotas de uma funcionalidade no grupo /api/v1.
type Registrar interface {
	Register(g *gin.RouterGroup)
}

func NewRouter(logger *slog.Logger, db Pinger, v1 ...Registrar) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), requestLogger(logger))
	r.GET("/health", health(logger, db))
	api := r.Group("/api/v1")
	for _, reg := range v1 {
		reg.Register(api)
	}
	return r
}

func requestLogger(logger *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		inicio := time.Now()
		c.Next()
		logger.Info("request",
			"method", c.Request.Method,
			"path", c.FullPath(),
			"status", c.Writer.Status(),
			"duration_ms", time.Since(inicio).Milliseconds(),
		)
	}
}
