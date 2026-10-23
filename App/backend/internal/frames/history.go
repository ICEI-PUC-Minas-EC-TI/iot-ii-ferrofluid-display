package frames

import (
	"time"

	"ferrofluid-display/backend/internal/auth"
)

// HistoryLimit é quantos quadros enviados cada usuário mantém no histórico.
const HistoryLimit = 10

// HistoryEntry é um quadro enviado com sucesso ao display por um usuário.
type HistoryEntry struct {
	ID        uint      `gorm:"primaryKey"`
	UserID    uint      `gorm:"not null;index:idx_history_user_id_id,priority:1"`
	User      auth.User `gorm:"constraint:OnDelete:CASCADE"`
	Rows      int       `gorm:"not null"`
	Columns   int       `gorm:"not null"`
	Data      []int     `gorm:"serializer:json;type:json;not null"`
	CreatedAt time.Time
}

func (HistoryEntry) TableName() string { return "frame_history" }
