package auth

import "golang.org/x/crypto/bcrypt"

// bcryptCost é variável só para os testes usarem o custo mínimo.
var bcryptCost = bcrypt.DefaultCost

func hashPassword(password string) (string, error) {
	h, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
	return string(h), err
}

func checkPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}
