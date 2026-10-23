package auth

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func init() { bcryptCost = bcrypt.MinCost }

// memRepo é um Repository em memória, com as mesmas regras de unicidade do banco.
type memRepo struct {
	mu    sync.Mutex
	users []*User
}

func (r *memRepo) Create(_ context.Context, u *User) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, o := range r.users {
		if o.Email == u.Email {
			return ErrEmailTaken
		}
		if o.Username == u.Username {
			return ErrUsernameTaken
		}
	}
	u.ID = uint(len(r.users) + 1)
	r.users = append(r.users, u)
	return nil
}

func (r *memRepo) FindByIdentifier(_ context.Context, id string) (*User, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, u := range r.users {
		if u.Email == id || u.Username == id {
			return u, nil
		}
	}
	return nil, ErrNotFound
}

var agora = time.Date(2026, 10, 23, 12, 0, 0, 0, time.UTC)

func novoService() (*Service, *Tokens) {
	tokens := NewTokens([]byte("segredo-de-teste-com-32-caracteres!"))
	return NewService(&memRepo{}, tokens, func() time.Time { return agora }), tokens
}

func cadastro() SignupInput {
	return SignupInput{Email: "Ana@Exemplo.com", Username: "ana.silva", Password: "senha-forte-1"}
}

func codigo(t *testing.T, err error) string {
	t.Helper()
	var ve *ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("err = %v, quer ValidationError", err)
	}
	return ve.Code
}

func TestSignupNormalizaEGuardaHash(t *testing.T) {
	svc, _ := novoService()
	u, err := svc.Signup(context.Background(), SignupInput{Email: "  Ana@Exemplo.com ", Username: "ANA.Silva", Password: "senha-forte-1"})
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if u.Email != "ana@exemplo.com" || u.Username != "ana.silva" {
		t.Errorf("não normalizou: %+v", u)
	}
	if u.PasswordHash == "" || u.PasswordHash == "senha-forte-1" {
		t.Errorf("senha não foi hasheada")
	}
}

func TestSignupValidaCampos(t *testing.T) {
	casos := []struct {
		nome string
		mut  func(*SignupInput)
		code string
	}{
		{"email sem arroba", func(s *SignupInput) { s.Email = "ana.exemplo.com" }, "invalid_email"},
		{"email vazio", func(s *SignupInput) { s.Email = "" }, "invalid_email"},
		{"usuário curto", func(s *SignupInput) { s.Username = "ab" }, "invalid_username"},
		{"usuário longo", func(s *SignupInput) { s.Username = strings.Repeat("a", 33) }, "invalid_username"},
		{"usuário com arroba", func(s *SignupInput) { s.Username = "ana@silva" }, "invalid_username"},
		{"usuário com espaço", func(s *SignupInput) { s.Username = "ana silva" }, "invalid_username"},
		{"senha curta", func(s *SignupInput) { s.Password = "1234567" }, "invalid_password"},
		{"senha acima de 72 bytes", func(s *SignupInput) { s.Password = strings.Repeat("a", 73) }, "invalid_password"},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			svc, _ := novoService()
			in := cadastro()
			c.mut(&in)
			_, err := svc.Signup(context.Background(), in)
			if got := codigo(t, err); got != c.code {
				t.Errorf("code = %s, quer %s", got, c.code)
			}
		})
	}
}

func TestSignupRejeitaDuplicados(t *testing.T) {
	svc, _ := novoService()
	if _, err := svc.Signup(context.Background(), cadastro()); err != nil {
		t.Fatal(err)
	}
	outro := cadastro()
	outro.Username = "outra.pessoa"
	if _, err := svc.Signup(context.Background(), outro); !errors.Is(err, ErrEmailTaken) {
		t.Errorf("err = %v, quer ErrEmailTaken", err)
	}
	outro = cadastro()
	outro.Email = "outro@exemplo.com"
	outro.Username = "ANA.SILVA"
	if _, err := svc.Signup(context.Background(), outro); !errors.Is(err, ErrUsernameTaken) {
		t.Errorf("err = %v, quer ErrUsernameTaken", err)
	}
}

func TestLoginPorEmailEPorUsuario(t *testing.T) {
	svc, tokens := novoService()
	if _, err := svc.Signup(context.Background(), cadastro()); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"ana@exemplo.com", " ANA@exemplo.com ", "ana.silva", "Ana.Silva"} {
		res, err := svc.Login(context.Background(), LoginInput{Identifier: id, Password: "senha-forte-1"})
		if err != nil {
			t.Fatalf("login com %q: %v", id, err)
		}
		uid, err := tokens.Parse(res.Token, agora)
		if err != nil || uid != res.User.ID {
			t.Errorf("token não corresponde ao usuário: uid=%d err=%v", uid, err)
		}
	}
}

func TestLoginPrazoDoToken(t *testing.T) {
	svc, _ := novoService()
	if _, err := svc.Signup(context.Background(), cadastro()); err != nil {
		t.Fatal(err)
	}
	curto, _ := svc.Login(context.Background(), LoginInput{Identifier: "ana.silva", Password: "senha-forte-1"})
	longo, _ := svc.Login(context.Background(), LoginInput{Identifier: "ana.silva", Password: "senha-forte-1", Remember: true})
	if !curto.ExpiresAt.Equal(agora.Add(12 * time.Hour)) {
		t.Errorf("curto expira em %v", curto.ExpiresAt)
	}
	if !longo.ExpiresAt.Equal(agora.Add(30 * 24 * time.Hour)) {
		t.Errorf("longo expira em %v", longo.ExpiresAt)
	}
}

func TestLoginCredenciaisInvalidas(t *testing.T) {
	svc, _ := novoService()
	if _, err := svc.Signup(context.Background(), cadastro()); err != nil {
		t.Fatal(err)
	}
	for _, in := range []LoginInput{
		{Identifier: "ana.silva", Password: "errada-errada"},
		{Identifier: "ninguem", Password: "senha-forte-1"},
		{Identifier: "", Password: ""},
	} {
		if _, err := svc.Login(context.Background(), in); !errors.Is(err, ErrInvalidCredentials) {
			t.Errorf("login %+v: err = %v, quer ErrInvalidCredentials", in, err)
		}
	}
}

func TestTokenExpiradoEAssinaturaErrada(t *testing.T) {
	tokens := NewTokens([]byte("segredo-de-teste-com-32-caracteres!"))
	tok, _, err := tokens.Issue(7, time.Hour, agora)
	if err != nil {
		t.Fatal(err)
	}
	if uid, err := tokens.Parse(tok, agora.Add(30*time.Minute)); err != nil || uid != 7 {
		t.Errorf("token válido: uid=%d err=%v", uid, err)
	}
	if _, err := tokens.Parse(tok, agora.Add(2*time.Hour)); err == nil {
		t.Error("token expirado foi aceito")
	}
	outro := NewTokens([]byte("outro-segredo-de-teste-com-32-chars"))
	if _, err := outro.Parse(tok, agora); err == nil {
		t.Error("assinatura de outro segredo foi aceita")
	}
	if _, err := tokens.Parse("lixo", agora); err == nil {
		t.Error("token malformado foi aceito")
	}
}
