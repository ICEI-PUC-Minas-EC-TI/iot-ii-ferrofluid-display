package config

import (
	"strings"
	"testing"
)

func env(m map[string]string) func(string) string {
	return func(k string) string { return m[k] }
}

func full() map[string]string {
	return map[string]string{
		"MYSQL_HOST":          "mysql",
		"MYSQL_PORT":          "3306",
		"MYSQL_DATABASE":      "db",
		"MYSQL_USER":          "user",
		"MYSQL_PASSWORD":      "pass",
		"DISPLAY_URL":         "http://192.168.0.72:8000",
		"DISPLAY_TOKEN":       "token-do-display",
		"JWT_SECRET":          "segredo-de-teste-com-32-caracteres!",
		"CORS_ALLOWED_ORIGIN": "http://localhost:5173",
	}
}

func TestLoadAplicaPortaPadrao(t *testing.T) {
	cfg, err := Load(env(full()))
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if cfg.Port != "8080" {
		t.Errorf("Port = %q, quer 8080", cfg.Port)
	}
	if cfg.MySQL.Host != "mysql" || cfg.MySQL.Password != "pass" {
		t.Errorf("MySQL não foi lido: %+v", cfg.MySQL)
	}
}

func TestLoadUsaPortaDoAmbiente(t *testing.T) {
	m := full()
	m["PORT"] = "9000"
	cfg, err := Load(env(m))
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if cfg.Port != "9000" {
		t.Errorf("Port = %q, quer 9000", cfg.Port)
	}
}

func TestLoadListaTodasAsVariaveisFaltando(t *testing.T) {
	m := full()
	delete(m, "MYSQL_HOST")
	delete(m, "MYSQL_PASSWORD")
	_, err := Load(env(m))
	if err == nil {
		t.Fatal("quer erro, veio nil")
	}
	for _, nome := range []string{"MYSQL_HOST", "MYSQL_PASSWORD"} {
		if !strings.Contains(err.Error(), nome) {
			t.Errorf("erro %q não cita %s", err, nome)
		}
	}
}

func TestLoadLeDisplay(t *testing.T) {
	cfg, err := Load(env(full()))
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if cfg.Display.URL != "http://192.168.0.72:8000" || cfg.Display.Token != "token-do-display" {
		t.Errorf("Display = %+v", cfg.Display)
	}
}

func TestLoadExigeDisplay(t *testing.T) {
	m := full()
	delete(m, "DISPLAY_URL")
	delete(m, "DISPLAY_TOKEN")
	_, err := Load(env(m))
	if err == nil || !strings.Contains(err.Error(), "DISPLAY_URL") || !strings.Contains(err.Error(), "DISPLAY_TOKEN") {
		t.Errorf("erro = %v, quer citar DISPLAY_URL e DISPLAY_TOKEN", err)
	}
}

func TestLoadLeSegredoJWT(t *testing.T) {
	cfg, err := Load(env(full()))
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if cfg.JWTSecret != "segredo-de-teste-com-32-caracteres!" {
		t.Errorf("JWTSecret = %q", cfg.JWTSecret)
	}
}

func TestLoadExigeSegredoJWT(t *testing.T) {
	m := full()
	delete(m, "JWT_SECRET")
	_, err := Load(env(m))
	if err == nil || !strings.Contains(err.Error(), "JWT_SECRET") {
		t.Errorf("erro = %v, quer citar JWT_SECRET", err)
	}
}

func TestLoadRejeitaSegredoJWTCurto(t *testing.T) {
	m := full()
	m["JWT_SECRET"] = "curto"
	_, err := Load(env(m))
	if err == nil || !strings.Contains(err.Error(), "JWT_SECRET") || !strings.Contains(err.Error(), "32") {
		t.Errorf("erro = %v, quer citar JWT_SECRET e 32", err)
	}
}
