// Package database abre a conexão com o MySQL via GORM.
package database

import (
	"fmt"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"

	"ferrofluid-display/backend/internal/config"
)

func Open(cfg config.MySQL) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?parseTime=true&charset=utf8mb4",
		cfg.User, cfg.Password, cfg.Host, cfg.Port, cfg.Database,
	)
	return gorm.Open(mysql.Open(dsn), &gorm.Config{})
}
