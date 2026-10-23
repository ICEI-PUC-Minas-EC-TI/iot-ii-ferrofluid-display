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
		"DISPLAY_ROWS":        "9",
		"DISPLAY_COLS":        "16",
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

func TestLoadLeDimensoesDoDisplay(t *testing.T) {
	cfg, err := Load(env(full()))
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if cfg.Display.Rows != 9 || cfg.Display.Columns != 16 {
		t.Errorf("Display = %+v, quer 9x16", cfg.Display)
	}
}

func TestLoadRejeitaDimensoesInvalidas(t *testing.T) {
	for _, valor := range []string{"abc", "0", "-3"} {
		m := full()
		m["DISPLAY_ROWS"] = valor
		_, err := Load(env(m))
		if err == nil || !strings.Contains(err.Error(), "DISPLAY_ROWS") {
			t.Errorf("DISPLAY_ROWS=%q: erro = %v, quer citar DISPLAY_ROWS", valor, err)
		}
	}
}

func TestLoadExigeDimensoesDoDisplay(t *testing.T) {
	m := full()
	delete(m, "DISPLAY_ROWS")
	delete(m, "DISPLAY_COLS")
	_, err := Load(env(m))
	if err == nil || !strings.Contains(err.Error(), "DISPLAY_ROWS") || !strings.Contains(err.Error(), "DISPLAY_COLS") {
		t.Errorf("erro = %v, quer citar DISPLAY_ROWS e DISPLAY_COLS", err)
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
