package auth

import (
	"context"
	"errors"
	"strings"

	mysqldriver "github.com/go-sql-driver/mysql"
	"gorm.io/gorm"
)

const mysqlDuplicateEntry = 1062

type Repository interface {
	// Create devolve ErrEmailTaken ou ErrUsernameTaken se o valor já existir.
	Create(ctx context.Context, u *User) error
	// FindByIdentifier busca por email (se contiver "@") ou por username; ErrNotFound se não houver.
	FindByIdentifier(ctx context.Context, identifier string) (*User, error)
}

type gormRepository struct{ db *gorm.DB }

func NewGormRepository(db *gorm.DB) Repository { return gormRepository{db} }

func (r gormRepository) Create(ctx context.Context, u *User) error {
	err := r.db.WithContext(ctx).Create(u).Error
	var me *mysqldriver.MySQLError
	if errors.As(err, &me) && me.Number == mysqlDuplicateEntry {
		switch {
		case strings.Contains(me.Message, "uq_users_email"):
			return ErrEmailTaken
		case strings.Contains(me.Message, "uq_users_username"):
			return ErrUsernameTaken
		}
	}
	return err
}

func (r gormRepository) FindByIdentifier(ctx context.Context, identifier string) (*User, error) {
	coluna := "username"
	if strings.Contains(identifier, "@") {
		coluna = "email"
	}
	var u User
	err := r.db.WithContext(ctx).Where(coluna+" = ?", identifier).First(&u).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &u, nil
}
