//go:build integration

package favorites

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sync"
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
	if err := database.Migrate(db, &auth.User{}, &Favorite{}); err != nil {
		t.Fatal(err)
	}
	return db
}

func novoUsuario(t *testing.T, db *gorm.DB) uint {
	t.Helper()
	sufixo := fmt.Sprint(time.Now().UnixNano())
	u := &auth.User{Email: "f" + sufixo + "@teste.com", Username: "f" + sufixo, PasswordHash: "x"}
	if err := db.Create(u).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Delete(&auth.User{}, u.ID) })
	return u.ID
}

func quadroN(n int) display.Frame { return display.Frame{Rows: n, Columns: 1, Data: []int{n % 2}} }

func TestFavoritosGorm(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormRepository(db)
	ctx := context.Background()
	u1, u2 := novoUsuario(t, db), novoUsuario(t, db)

	a, err := repo.Create(ctx, u1, "primeiro", quadroN(1))
	if err != nil || a.ID == 0 {
		t.Fatalf("Create: %v %+v", err, a)
	}
	b, _ := repo.Create(ctx, u1, "segundo", quadroN(2))
	if _, err := repo.Create(ctx, u2, "do outro", quadroN(3)); err != nil {
		t.Fatal(err)
	}

	lista, _ := repo.List(ctx, u1)
	if len(lista) != 2 || lista[0].ID != b.ID || lista[1].ID != a.ID {
		t.Errorf("lista (mais recente primeiro) = %+v", lista)
	}
	if lista[0].Name != "segundo" || len(lista[0].Data) != 1 {
		t.Errorf("campos não voltaram: %+v", lista[0])
	}

	if _, err := repo.Get(ctx, u2, a.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("Get alheio: err = %v", err)
	}
	if err := repo.Delete(ctx, u2, a.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("Delete alheio: err = %v", err)
	}
	if err := repo.Delete(ctx, u1, a.ID); err != nil {
		t.Errorf("Delete próprio: %v", err)
	}
	if err := repo.Delete(ctx, u1, a.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("Delete repetido: err = %v", err)
	}
}

func TestLimiteDeFavoritosGorm(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormRepository(db)
	ctx := context.Background()
	u := novoUsuario(t, db)

	for i := 0; i < FavoritesLimit; i++ {
		if _, err := repo.Create(ctx, u, "f", quadroN(1)); err != nil {
			t.Fatalf("favorito %d: %v", i+1, err)
		}
	}
	if _, err := repo.Create(ctx, u, "extra", quadroN(1)); !errors.Is(err, ErrLimitReached) {
		t.Errorf("51º: err = %v, quer ErrLimitReached", err)
	}
	outro := novoUsuario(t, db)
	if _, err := repo.Create(ctx, outro, "livre", quadroN(1)); err != nil {
		t.Errorf("outro usuário não deveria ser afetado: %v", err)
	}
}

func TestLimiteDeFavoritosSobConcorrencia(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormRepository(db)
	ctx := context.Background()
	u := novoUsuario(t, db)
	for i := 0; i < 40; i++ {
		if _, err := repo.Create(ctx, u, "f", quadroN(1)); err != nil {
			t.Fatal(err)
		}
	}

	var wg sync.WaitGroup
	var mu sync.Mutex
	ok, limite := 0, 0
	for i := 0; i < 30; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := repo.Create(ctx, u, "c", quadroN(1))
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				ok++
			case errors.Is(err, ErrLimitReached):
				limite++
			default:
				t.Errorf("erro inesperado: %v", err)
			}
		}()
	}
	wg.Wait()

	if ok != 10 || limite != 20 {
		t.Errorf("criados=%d recusados=%d, quer 10 e 20", ok, limite)
	}
	if lista, _ := repo.List(ctx, u); len(lista) != FavoritesLimit {
		t.Errorf("total = %d, quer %d", len(lista), FavoritesLimit)
	}
}

func TestFavoritosSomemQuandoUsuarioEApagado(t *testing.T) {
	db := abreBanco(t)
	repo := NewGormRepository(db)
	u := novoUsuario(t, db)
	if _, err := repo.Create(context.Background(), u, "x", quadroN(1)); err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&auth.User{}, u).Error; err != nil {
		t.Fatal(err)
	}
	var n int64
	db.Model(&Favorite{}).Where("user_id = ?", u).Count(&n)
	if n != 0 {
		t.Errorf("restaram %d favoritos após apagar o usuário (cascade)", n)
	}
}
