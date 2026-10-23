package frames

import (
	"context"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"ferrofluid-display/backend/internal/display"
)

type HistoryRepository interface {
	// Add grava o quadro e descarta o que passar de HistoryLimit para esse usuário.
	Add(ctx context.Context, userID uint, f display.Frame) error
	// List devolve o histórico do usuário, do mais recente para o mais antigo.
	List(ctx context.Context, userID uint) ([]HistoryEntry, error)
	Clear(ctx context.Context, userID uint) error
}

type gormHistoryRepository struct{ db *gorm.DB }

func NewGormHistoryRepository(db *gorm.DB) HistoryRepository { return gormHistoryRepository{db} }

func (r gormHistoryRepository) Add(ctx context.Context, userID uint, f display.Frame) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		e := HistoryEntry{UserID: userID, Rows: f.Rows, Columns: f.Columns, Data: f.Data}
		if err := tx.Omit(clause.Associations).Create(&e).Error; err != nil {
			return err
		}
		// A subconsulta aninhada contorna a restrição do MySQL a LIMIT dentro de IN.
		return tx.Exec(
			`DELETE FROM frame_history WHERE user_id = ? AND id NOT IN (
				SELECT id FROM (SELECT id FROM frame_history WHERE user_id = ? ORDER BY id DESC LIMIT ?) AS recentes
			)`, userID, userID, HistoryLimit).Error
	})
}

func (r gormHistoryRepository) List(ctx context.Context, userID uint) ([]HistoryEntry, error) {
	var entries []HistoryEntry
	err := r.db.WithContext(ctx).Where("user_id = ?", userID).Order("id DESC").Find(&entries).Error
	return entries, err
}

func (r gormHistoryRepository) Clear(ctx context.Context, userID uint) error {
	return r.db.WithContext(ctx).Where("user_id = ?", userID).Delete(&HistoryEntry{}).Error
}
