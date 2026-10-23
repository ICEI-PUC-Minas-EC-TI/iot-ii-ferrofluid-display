package auth

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/apierror"
)

const maxBodyBytes = 64 << 10

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc} }

func (h *Handler) Register(g *gin.RouterGroup) {
	a := g.Group("/auth")
	a.POST("/signup", h.signup)
	a.POST("/login", h.login)
}

type userResponse struct {
	ID       uint   `json:"id"`
	Email    string `json:"email"`
	Username string `json:"username"`
}

func toResponse(u User) userResponse { return userResponse{u.ID, u.Email, u.Username} }

type signupRequest struct {
	Email    string `json:"email"`
	Username string `json:"username"`
	Password string `json:"password"`
}

type loginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
	Remember   bool   `json:"remember"`
}

type loginResponse struct {
	Token     string       `json:"token"`
	ExpiresAt time.Time    `json:"expiresAt"`
	User      userResponse `json:"user"`
}

func bind(c *gin.Context, v any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
	if err := c.ShouldBindJSON(v); err != nil {
		apierror.Write(c, http.StatusBadRequest, "invalid_json", "corpo da requisição inválido")
		return false
	}
	return true
}

func (h *Handler) signup(c *gin.Context) {
	var req signupRequest
	if !bind(c, &req) {
		return
	}
	u, err := h.svc.Signup(c.Request.Context(), SignupInput(req))
	var ve *ValidationError
	switch {
	case err == nil:
		c.JSON(http.StatusCreated, toResponse(u))
	case errors.As(err, &ve):
		apierror.Write(c, http.StatusUnprocessableEntity, ve.Code, ve.Message)
	case errors.Is(err, ErrEmailTaken):
		apierror.Write(c, http.StatusConflict, "email_taken", "este email já está cadastrado")
	case errors.Is(err, ErrUsernameTaken):
		apierror.Write(c, http.StatusConflict, "username_taken", "este nome de usuário já está em uso")
	default:
		_ = c.Error(err)
		apierror.Write(c, http.StatusInternalServerError, "internal_error", "erro interno")
	}
}

func (h *Handler) login(c *gin.Context) {
	var req loginRequest
	if !bind(c, &req) {
		return
	}
	res, err := h.svc.Login(c.Request.Context(), LoginInput(req))
	switch {
	case err == nil:
		c.JSON(http.StatusOK, loginResponse{res.Token, res.ExpiresAt, toResponse(res.User)})
	case errors.Is(err, ErrInvalidCredentials):
		apierror.Write(c, http.StatusUnauthorized, "invalid_credentials", "email, usuário ou senha incorretos")
	default:
		_ = c.Error(err)
		apierror.Write(c, http.StatusInternalServerError, "internal_error", "erro interno")
	}
}
