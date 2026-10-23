package favorites

import (
	"context"
	"errors"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/display"
)

type Repository interface {
	// Create devolve ErrLimitReached se o usuário já tiver FavoritesLimit favoritos.
	Create(ctx context.Context, userID uint, name string, f display.Frame) (Favorite, error)
	// List devolve os favoritos do usuário, do mais recente para o mais antigo.
	List(ctx context.Context, userID uint) ([]Favorite, error)
	// Get e Delete devolvem ErrNotFound se o favorito não existir ou for de outro usuário.
	Get(ctx context.Context, userID, id uint) (Favorite, error)
	Delete(ctx context.Context, userID, id uint) error
}

type gormRepository struct{ db *gorm.DB }

func NewGormRepository(db *gorm.DB) Repository { return gormRepository{db} }

func (r gormRepository) Create(ctx context.Context, userID uint, name string, f display.Frame) (Favorite, error) {
	fav := Favorite{UserID: userID, Name: name, Rows: f.Rows, Columns: f.Columns, Data: f.Data}
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Trava a linha do usuário para que criações simultâneas não passem do teto.
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").First(&auth.User{}, userID).Error; err != nil {
			return err
		}
		var n int64
		if err := tx.Model(&Favorite{}).Where("user_id = ?", userID).Count(&n).Error; err != nil {
			return err
		}
		if n >= FavoritesLimit {
			return ErrLimitReached
		}
		return tx.Omit(clause.Associations).Create(&fav).Error
	})
	return fav, err
}

func (r gormRepository) List(ctx context.Context, userID uint) ([]Favorite, error) {
	var favs []Favorite
	err := r.db.WithContext(ctx).Where("user_id = ?", userID).Order("id DESC").Find(&favs).Error
	return favs, err
}

func (r gormRepository) Get(ctx context.Context, userID, id uint) (Favorite, error) {
	var fav Favorite
	err := r.db.WithContext(ctx).Where("id = ? AND user_id = ?", id, userID).First(&fav).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return Favorite{}, ErrNotFound
	}
	return fav, err
}

func (r gormRepository) Delete(ctx context.Context, userID, id uint) error {
	res := r.db.WithContext(ctx).Where("id = ? AND user_id = ?", id, userID).Delete(&Favorite{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}
