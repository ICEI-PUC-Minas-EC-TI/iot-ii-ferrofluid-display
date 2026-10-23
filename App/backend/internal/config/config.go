// Package config lê e valida a configuração do backend a partir do ambiente.
package config

import (
	"fmt"
	"strings"
)

type MySQL struct {
	Host     string
	Port     string
	Database string
	User     string
	Password string
}

type Config struct {
	Port  string
	MySQL MySQL
}

// Load lê a configuração usando getenv (os.Getenv em produção). Se faltar
// variável obrigatória, o erro lista todas de uma vez.
func Load(getenv func(string) string) (Config, error) {
	var faltando []string
	obrigatoria := func(nome string) string {
		v := getenv(nome)
		if v == "" {
			faltando = append(faltando, nome)
		}
		return v
	}

	cfg := Config{
		Port: getenv("PORT"),
		MySQL: MySQL{
			Host:     obrigatoria("MYSQL_HOST"),
			Port:     obrigatoria("MYSQL_PORT"),
			Database: obrigatoria("MYSQL_DATABASE"),
			User:     obrigatoria("MYSQL_USER"),
			Password: obrigatoria("MYSQL_PASSWORD"),
		},
	}
	if cfg.Port == "" {
		cfg.Port = "8080"
	}

	if len(faltando) > 0 {
		return Config{}, fmt.Errorf("variáveis de ambiente obrigatórias ausentes: %s", strings.Join(faltando, ", "))
	}
	return cfg, nil
}
