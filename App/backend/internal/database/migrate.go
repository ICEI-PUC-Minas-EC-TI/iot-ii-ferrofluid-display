package database

import "gorm.io/gorm"

// Migrate cria as tabelas e adiciona colunas novas (AutoMigrate nunca remove nem renomeia).
func Migrate(db *gorm.DB, models ...any) error {
	return db.AutoMigrate(models...)
}
