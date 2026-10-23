package auth

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/apierror"
)

const userIDKey = "auth.userID"

// Require exige "Authorization: Bearer <jwt>" válido e guarda o id do usuário no contexto.
func Require(tokens *Tokens, now func() time.Time) gin.HandlerFunc {
	return func(c *gin.Context) {
		scheme, token, ok := strings.Cut(c.GetHeader("Authorization"), " ")
		if !ok || !strings.EqualFold(scheme, "Bearer") || token == "" {
			apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
			return
		}
		id, err := tokens.Parse(token, now())
		if err != nil {
			apierror.Write(c, http.StatusUnauthorized, "unauthorized", "token ausente ou inválido")
			return
		}
		c.Set(userIDKey, id)
		c.Next()
	}
}

// UserID devolve o id do usuário autenticado; só vale depois do Require.
func UserID(c *gin.Context) (uint, bool) {
	id, ok := c.Get(userIDKey)
	if !ok {
		return 0, false
	}
	uid, ok := id.(uint)
	return uid, ok
}
