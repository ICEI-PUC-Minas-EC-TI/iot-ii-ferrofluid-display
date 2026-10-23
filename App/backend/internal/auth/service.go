package auth

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	ttlCurto = 12 * time.Hour
	ttlLongo = 30 * 24 * time.Hour

	minPasswordChars = 8
	maxPasswordBytes = 72 // limite do bcrypt
	maxEmailChars    = 254
)

var (
	emailRE    = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)
	usernameRE = regexp.MustCompile(`^[a-z0-9_.-]{3,32}$`)
)

type SignupInput struct{ Email, Username, Password string }

type LoginInput struct {
	Identifier string
	Password   string
	Remember   bool
}

type LoginResult struct {
	Token     string
	ExpiresAt time.Time
	User      User
}

type Service struct {
	repo      Repository
	tokens    *Tokens
	now       func() time.Time
	dummyHash string // para gastar o mesmo tempo quando o usuário não existe
}

func NewService(repo Repository, tokens *Tokens, now func() time.Time) *Service {
	dummy, _ := hashPassword("senha-descartavel")
	return &Service{repo: repo, tokens: tokens, now: now, dummyHash: dummy}
}

func normalize(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func (s *Service) Signup(ctx context.Context, in SignupInput) (User, error) {
	email, username := normalize(in.Email), normalize(in.Username)

	if len(email) > maxEmailChars || !emailRE.MatchString(email) {
		return User{}, &ValidationError{"invalid_email", "informe um email válido"}
	}
	if !usernameRE.MatchString(username) {
		return User{}, &ValidationError{"invalid_username", "o usuário deve ter de 3 a 32 caracteres entre letras minúsculas, números, _ . -"}
	}
	if utf8.RuneCountInString(in.Password) < minPasswordChars || len(in.Password) > maxPasswordBytes {
		return User{}, &ValidationError{"invalid_password", "a senha deve ter de 8 caracteres a 72 bytes"}
	}

	hash, err := hashPassword(in.Password)
	if err != nil {
		return User{}, err
	}
	u := User{Email: email, Username: username, PasswordHash: hash}
	if err := s.repo.Create(ctx, &u); err != nil {
		return User{}, err
	}
	return u, nil
}

func (s *Service) Login(ctx context.Context, in LoginInput) (LoginResult, error) {
	u, err := s.repo.FindByIdentifier(ctx, normalize(in.Identifier))
	if errors.Is(err, ErrNotFound) {
		checkPassword(s.dummyHash, in.Password)
		return LoginResult{}, ErrInvalidCredentials
	}
	if err != nil {
		return LoginResult{}, err
	}
	if !checkPassword(u.PasswordHash, in.Password) {
		return LoginResult{}, ErrInvalidCredentials
	}

	ttl := ttlCurto
	if in.Remember {
		ttl = ttlLongo
	}
	token, exp, err := s.tokens.Issue(u.ID, ttl, s.now())
	if err != nil {
		return LoginResult{}, err
	}
	return LoginResult{Token: token, ExpiresAt: exp, User: *u}, nil
}
