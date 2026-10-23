// Package database abre a conexão com o MySQL via GORM.
package database

import (
	"fmt"
	"log"
	"os"
	"time"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"ferrofluid-display/backend/internal/config"
)

func Open(cfg config.MySQL) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?parseTime=true&charset=utf8mb4",
		cfg.User, cfg.Password, cfg.Host, cfg.Port, cfg.Database,
	)
	// "Registro não encontrado" é um resultado normal aqui (login de usuário inexistente, 404), não erro.
	gormLogger := logger.New(log.New(os.Stderr, "", log.LstdFlags), logger.Config{
		SlowThreshold:             200 * time.Millisecond,
		LogLevel:                  logger.Warn,
		IgnoreRecordNotFoundError: true,
	})
	return gorm.Open(mysql.Open(dsn), &gorm.Config{Logger: gormLogger})
}
