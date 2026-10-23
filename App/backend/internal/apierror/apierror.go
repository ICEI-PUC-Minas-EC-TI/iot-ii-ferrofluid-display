// Package apierror padroniza a resposta de erro da API: {"error":{"code","message"}}.
package apierror

import "github.com/gin-gonic/gin"

type body struct {
	Error detail `json:"error"`
}

type detail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// Write responde com o status e aborta a cadeia de handlers.
func Write(c *gin.Context, status int, code, message string) {
	c.AbortWithStatusJSON(status, body{Error: detail{Code: code, Message: message}})
}
