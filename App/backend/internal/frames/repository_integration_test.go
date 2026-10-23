//go:build integration

package frames

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"gorm.io/gorm"

	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/config"
	"ferrofluid-display/backend/internal/database"
	"ferrofluid-display/backend/internal/display"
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
	if err := database.Migrate(db, &auth.User{}, &HistoryEntry{}); err != nil {
		t.Fatal(err)
	}
	return db
}

func novoUsuario(t *testing.T, db *gorm.DB) uint {
	t.Helper()
	sufixo := fmt.Sprint(time.Now().UnixNano())
	u := &auth.User{Email: "h" + sufixo + "@teste.com", Username: "h" + sufixo, PasswordHash: "x"}
	if err := db.Create(u).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Delete(&auth.User{}, u.ID) })
	return u.ID
}

// quadro usa Rows como marcador da ordem de envio (o repositório não valida).
func quadro(n int) display.Frame { return display.Frame{Rows: n, Columns: 1, Data: []int{n % 2}} }

func TestHistoricoGorm(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormHistoryRepository(db)
	ctx := context.Background()
	u1, u2 := novoUsuario(t, db), novoUsuario(t, db)

	for i := 1; i <= 12; i++ {
		if err := repo.Add(ctx, u1, quadro(i)); err != nil {
			t.Fatal(err)
		}
	}
	if err := repo.Add(ctx, u2, quadro(99)); err != nil {
		t.Fatal(err)
	}

	got, err := repo.List(ctx, u1)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != HistoryLimit {
		t.Fatalf("u1 tem %d itens, quer %d", len(got), HistoryLimit)
	}
	for i, e := range got {
		if want := 12 - i; e.Rows != want {
			t.Errorf("posição %d: Rows = %d, quer %d (mais recente primeiro)", i, e.Rows, want)
		}
	}
	if len(got[0].Data) != 1 {
		t.Errorf("Data não voltou do JSON: %+v", got[0].Data)
	}

	if other, _ := repo.List(ctx, u2); len(other) != 1 || other[0].Rows != 99 {
		t.Errorf("u2 deveria manter só o seu item: %+v", other)
	}

	if err := repo.Clear(ctx, u1); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.List(ctx, u1); len(got) != 0 {
		t.Errorf("u1 deveria estar vazio: %+v", got)
	}
	if other, _ := repo.List(ctx, u2); len(other) != 1 {
		t.Errorf("Clear de u1 apagou itens de u2")
	}
}

func TestHistoricoSomeQuandoUsuarioEApagado(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormHistoryRepository(db)
	ctx := context.Background()
	u := novoUsuario(t, db)
	if err := repo.Add(ctx, u, quadro(1)); err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&auth.User{}, u).Error; err != nil {
		t.Fatal(err)
	}
	var n int64
	db.Model(&HistoryEntry{}).Where("user_id = ?", u).Count(&n)
	if n != 0 {
		t.Errorf("restaram %d itens após apagar o usuário (cascade)", n)
	}
}
