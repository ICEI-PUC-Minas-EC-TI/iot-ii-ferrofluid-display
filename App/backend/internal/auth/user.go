// Package auth cuida de usuários, senhas e tokens JWT.
package auth

import (
	"errors"
	"time"
)

var (
	ErrNotFound           = errors.New("usuário não encontrado")
	ErrEmailTaken         = errors.New("email já cadastrado")
	ErrUsernameTaken      = errors.New("nome de usuário já cadastrado")
	ErrInvalidCredentials = errors.New("credenciais inválidas")
)

// User guarda email e username sempre normalizados (aparados, em minúsculas).
type User struct {
	ID           uint   `gorm:"primaryKey"`
	Email        string `gorm:"size:254;not null;uniqueIndex:uq_users_email"`
	Username     string `gorm:"size:32;not null;uniqueIndex:uq_users_username"`
	PasswordHash string `gorm:"size:60;not null"`
	CreatedAt    time.Time
}

// ValidationError é um campo de cadastro rejeitado; Code vai para a API.
type ValidationError struct {
	Code    string
	Message string
}

func (e *ValidationError) Error() string { return e.Message }
