package auth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func init() { gin.SetMode(gin.ReleaseMode) }

func novoRouter() (*gin.Engine, *Tokens) {
	svc, tokens := novoService()
	r := gin.New()
	NewHandler(svc).Register(r.Group("/api/v1"))
	prot := r.Group("/protegido", Require(tokens, func() time.Time { return agora }))
	prot.GET("", func(c *gin.Context) {
		id, _ := UserID(c)
		c.JSON(http.StatusOK, gin.H{"id": id})
	})
	return r, tokens
}

func post(r *gin.Engine, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(rec, req)
	return rec
}

const corpoCadastro = `{"email":"ana@exemplo.com","username":"ana.silva","password":"senha-forte-1"}`

func TestSignupHTTP(t *testing.T) {
	r, _ := novoRouter()
	rec := post(r, "/api/v1/auth/signup", corpoCadastro)
	if rec.Code != 201 {
		t.Fatalf("status = %d (%s)", rec.Code, rec.Body)
	}
	if got := rec.Body.String(); got != `{"id":1,"email":"ana@exemplo.com","username":"ana.silva"}` {
		t.Errorf("corpo = %s", got)
	}
	if strings.Contains(rec.Body.String(), "hash") || strings.Contains(rec.Body.String(), "senha-forte") {
		t.Errorf("corpo vaza dados da senha: %s", rec.Body)
	}
}

func TestSignupHTTPErros(t *testing.T) {
	casos := []struct {
		nome   string
		body   string
		status int
		code   string
	}{
		{"json malformado", `{"email":`, 400, "invalid_json"},
		{"email inválido", `{"email":"x","username":"ana.silva","password":"senha-forte-1"}`, 422, "invalid_email"},
		{"usuário inválido", `{"email":"a@b.co","username":"a","password":"senha-forte-1"}`, 422, "invalid_username"},
		{"senha curta", `{"email":"a@b.co","username":"ana.silva","password":"123"}`, 422, "invalid_password"},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			r, _ := novoRouter()
			rec := post(r, "/api/v1/auth/signup", c.body)
			if rec.Code != c.status || !strings.Contains(rec.Body.String(), `"code":"`+c.code+`"`) {
				t.Errorf("status=%d corpo=%s", rec.Code, rec.Body)
			}
		})
	}
}

func TestSignupHTTPConflitos(t *testing.T) {
	r, _ := novoRouter()
	post(r, "/api/v1/auth/signup", corpoCadastro)
	rec := post(r, "/api/v1/auth/signup", `{"email":"ANA@exemplo.com","username":"outra","password":"senha-forte-1"}`)
	if rec.Code != 409 || !strings.Contains(rec.Body.String(), `"email_taken"`) {
		t.Errorf("email: status=%d corpo=%s", rec.Code, rec.Body)
	}
	rec = post(r, "/api/v1/auth/signup", `{"email":"outro@exemplo.com","username":"Ana.Silva","password":"senha-forte-1"}`)
	if rec.Code != 409 || !strings.Contains(rec.Body.String(), `"username_taken"`) {
		t.Errorf("usuário: status=%d corpo=%s", rec.Code, rec.Body)
	}
}

func TestLoginHTTP(t *testing.T) {
	r, tokens := novoRouter()
	post(r, "/api/v1/auth/signup", corpoCadastro)

	rec := post(r, "/api/v1/auth/login", `{"identifier":"ana.silva","password":"senha-forte-1","remember":true}`)
	if rec.Code != 200 {
		t.Fatalf("status = %d (%s)", rec.Code, rec.Body)
	}
	var res struct {
		Token     string    `json:"token"`
		ExpiresAt time.Time `json:"expiresAt"`
		User      struct {
			ID       uint   `json:"id"`
			Email    string `json:"email"`
			Username string `json:"username"`
		} `json:"user"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.User.Username != "ana.silva" || res.User.Email != "ana@exemplo.com" {
		t.Errorf("user = %+v", res.User)
	}
	if !res.ExpiresAt.Equal(agora.Add(30 * 24 * time.Hour)) {
		t.Errorf("expiresAt = %v", res.ExpiresAt)
	}
	if uid, err := tokens.Parse(res.Token, agora); err != nil || uid != res.User.ID {
		t.Errorf("token inválido: uid=%d err=%v", uid, err)
	}
}

func TestLoginHTTPCredenciaisInvalidas(t *testing.T) {
	r, _ := novoRouter()
	post(r, "/api/v1/auth/signup", corpoCadastro)
	a := post(r, "/api/v1/auth/login", `{"identifier":"ana.silva","password":"errada-errada"}`)
	b := post(r, "/api/v1/auth/login", `{"identifier":"ninguem","password":"errada-errada"}`)
	if a.Code != 401 || b.Code != 401 || a.Body.String() != b.Body.String() {
		t.Errorf("respostas diferem: %d %s | %d %s", a.Code, a.Body, b.Code, b.Body)
	}
	if !strings.Contains(a.Body.String(), `"invalid_credentials"`) {
		t.Errorf("corpo = %s", a.Body)
	}
	if rec := post(r, "/api/v1/auth/login", `{`); rec.Code != 400 {
		t.Errorf("json malformado: status = %d", rec.Code)
	}
}

func TestRequire(t *testing.T) {
	r, tokens := novoRouter()
	chama := func(header string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/protegido", nil)
		if header != "" {
			req.Header.Set("Authorization", header)
		}
		r.ServeHTTP(rec, req)
		return rec
	}
	for _, h := range []string{"", "Bearer", "Bearer lixo", "Basic abc", "token-sem-esquema"} {
		rec := chama(h)
		if rec.Code != 401 || !strings.Contains(rec.Body.String(), `"unauthorized"`) {
			t.Errorf("header %q: status=%d corpo=%s", h, rec.Code, rec.Body)
		}
	}
	expirado, _, _ := tokens.Issue(1, time.Minute, agora.Add(-time.Hour))
	if rec := chama("Bearer " + expirado); rec.Code != 401 {
		t.Errorf("expirado: status = %d", rec.Code)
	}
	ok, _, _ := tokens.Issue(42, time.Hour, agora)
	rec := chama("Bearer " + ok)
	if rec.Code != 200 || rec.Body.String() != `{"id":42}` {
		t.Errorf("válido: status=%d corpo=%s", rec.Code, rec.Body)
	}
}
