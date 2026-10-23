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

// Routes separa as rotas públicas das que exigem autenticação.
type Routes struct {
	Public    []Registrar
	Protected []Registrar
	// CORSOrigin é a única origem de navegador autorizada; vazio desliga o CORS.
	CORSOrigin string
}

// NewRouter monta /health e o grupo /api/v1; as rotas protegidas passam por require.
func NewRouter(logger *slog.Logger, db Pinger, require gin.HandlerFunc, routes Routes) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), requestLogger(logger))
	if routes.CORSOrigin != "" {
		r.Use(cors(routes.CORSOrigin))
	}
	r.GET("/health", health(logger, db))

	api := r.Group("/api/v1")
	for _, reg := range routes.Public {
		reg.Register(api)
	}
	if len(routes.Protected) > 0 {
		protected := api.Group("", require)
		for _, reg := range routes.Protected {
			reg.Register(protected)
		}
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
