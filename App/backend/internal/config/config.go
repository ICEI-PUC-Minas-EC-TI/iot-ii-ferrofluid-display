// Package config lê e valida a configuração do backend a partir do ambiente.
package config

import (
	"fmt"
	"strconv"
	"strings"
)

type MySQL struct {
	Host     string
	Port     string
	Database string
	User     string
	Password string
}

type Display struct {
	Rows    int
	Columns int
}

const minJWTSecretLen = 32

type Config struct {
	Port              string
	JWTSecret         string
	CORSAllowedOrigin string
	MySQL             MySQL
	Display           Display
}

// Load lê a configuração usando getenv (os.Getenv em produção). Se faltar
// variável obrigatória, o erro lista todas de uma vez.
func Load(getenv func(string) string) (Config, error) {
	var faltando, invalidas []string
	obrigatoria := func(nome string) string {
		v := getenv(nome)
		if v == "" {
			faltando = append(faltando, nome)
		}
		return v
	}

	inteiroPositivo := func(nome string) int {
		v := obrigatoria(nome)
		if v == "" {
			return 0
		}
		n, err := strconv.Atoi(v)
		if err != nil || n <= 0 {
			invalidas = append(invalidas, nome)
			return 0
		}
		return n
	}

	cfg := Config{
		Port:              getenv("PORT"),
		JWTSecret:         obrigatoria("JWT_SECRET"),
		CORSAllowedOrigin: obrigatoria("CORS_ALLOWED_ORIGIN"),
		MySQL: MySQL{
			Host:     obrigatoria("MYSQL_HOST"),
			Port:     obrigatoria("MYSQL_PORT"),
			Database: obrigatoria("MYSQL_DATABASE"),
			User:     obrigatoria("MYSQL_USER"),
			Password: obrigatoria("MYSQL_PASSWORD"),
		},
		Display: Display{
			Rows:    inteiroPositivo("DISPLAY_ROWS"),
			Columns: inteiroPositivo("DISPLAY_COLS"),
		},
	}
	if cfg.Port == "" {
		cfg.Port = "8080"
	}

	var problemas []string
	if cfg.JWTSecret != "" && len(cfg.JWTSecret) < minJWTSecretLen {
		problemas = append(problemas, fmt.Sprintf("JWT_SECRET deve ter ao menos %d caracteres", minJWTSecretLen))
	}
	if len(faltando) > 0 {
		problemas = append(problemas, "variáveis de ambiente obrigatórias ausentes: "+strings.Join(faltando, ", "))
	}
	if len(invalidas) > 0 {
		problemas = append(problemas, "devem ser inteiros positivos: "+strings.Join(invalidas, ", "))
	}
	if len(problemas) > 0 {
		return Config{}, fmt.Errorf("%s", strings.Join(problemas, "; "))
	}
	return cfg, nil
}
