//go:build integration

package auth

import (
	"context"
	"errors"
	"fmt"
	"os"
	"testing"
	"time"

	"gorm.io/gorm"

	"ferrofluid-display/backend/internal/config"
	"ferrofluid-display/backend/internal/database"
)

func abreBanco(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := database.Open(config.MySQL{
		Host: os.Getenv("MYSQL_HOST"), Port: os.Getenv("MYSQL_PORT"), Database: os.Getenv("MYSQL_DATABASE"),
		User: os.Getenv("MYSQL_USER"), Password: os.Getenv("MYSQL_PASSWORD"),
	})
	if err != nil {
		t.Fatalf("MySQL indisponível: %v", err)
	}
	if err := database.Migrate(db, &User{}); err != nil {
		t.Fatal(err)
	}
	return db
}

func novoUsuario(t *testing.T, db *gorm.DB) *User {
	t.Helper()
	sufixo := fmt.Sprint(time.Now().UnixNano())
	u := &User{Email: "it" + sufixo + "@teste.com", Username: "it" + sufixo, PasswordHash: "x"}
	t.Cleanup(func() { db.Unscoped().Where("email = ?", u.Email).Delete(&User{}) })
	return u
}

func TestRepositorioGorm(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormRepository(db)
	ctx := context.Background()

	u := novoUsuario(t, db)
	if err := repo.Create(ctx, u); err != nil || u.ID == 0 {
		t.Fatalf("Create: id=%d err=%v", u.ID, err)
	}

	for _, id := range []string{u.Email, u.Username} {
		got, err := repo.FindByIdentifier(ctx, id)
		if err != nil || got.ID != u.ID {
			t.Errorf("FindByIdentifier(%q): %v %v", id, got, err)
		}
	}
	if _, err := repo.FindByIdentifier(ctx, "nao-existe"); !errors.Is(err, ErrNotFound) {
		t.Errorf("err = %v, quer ErrNotFound", err)
	}

	mesmoEmail := &User{Email: u.Email, Username: "outro" + u.Username, PasswordHash: "x"}
	if err := repo.Create(ctx, mesmoEmail); !errors.Is(err, ErrEmailTaken) {
		t.Errorf("err = %v, quer ErrEmailTaken", err)
	}
	mesmoUsuario := &User{Email: "outro" + u.Email, Username: u.Username, PasswordHash: "x"}
	if err := repo.Create(ctx, mesmoUsuario); !errors.Is(err, ErrUsernameTaken) {
		t.Errorf("err = %v, quer ErrUsernameTaken", err)
	}
}
