// Package favorites guarda os quadros que o usuário salvou com um nome.
package favorites

import (
	"errors"
	"time"

	"ferrofluid-display/backend/internal/auth"
)

// FavoritesLimit é quantos favoritos cada usuário pode ter.
const FavoritesLimit = 50

var (
	ErrNotFound     = errors.New("favorito não encontrado")
	ErrLimitReached = errors.New("limite de favoritos atingido")
)

// Favorite é uma cópia independente do quadro: não aponta para o histórico.
type Favorite struct {
	ID        uint      `gorm:"primaryKey"`
	UserID    uint      `gorm:"not null;index"`
	User      auth.User `gorm:"constraint:OnDelete:CASCADE"`
	Name      string    `gorm:"size:50;not null"`
	Rows      int       `gorm:"not null"`
	Columns   int       `gorm:"not null"`
	Data      []int     `gorm:"serializer:json;type:json;not null"`
	CreatedAt time.Time
}

func (Favorite) TableName() string { return "favorite_frames" }

// ValidationError é um campo rejeitado; Code vai para a API.
type ValidationError struct {
	Code    string
	Message string
}

func (e *ValidationError) Error() string { return e.Message }
