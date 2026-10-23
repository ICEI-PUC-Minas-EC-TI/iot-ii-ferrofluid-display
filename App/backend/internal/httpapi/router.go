// Package httpapi monta o roteador Gin e seus middlewares.
package httpapi

import (
	"log/slog"
	"time"

	"github.com/gin-gonic/gin"
)

func NewRouter(logger *slog.Logger, db Pinger) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), requestLogger(logger))
	r.GET("/health", health(logger, db))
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
