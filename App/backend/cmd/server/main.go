package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"

	"ferrofluid-display/backend/internal/animations"
	"ferrofluid-display/backend/internal/auth"
	"ferrofluid-display/backend/internal/config"
	"ferrofluid-display/backend/internal/database"
	"ferrofluid-display/backend/internal/display"
	"ferrofluid-display/backend/internal/favorites"
	"ferrofluid-display/backend/internal/frames"
	"ferrofluid-display/backend/internal/httpapi"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(logger); err != nil {
		logger.Error("backend encerrado com erro", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg, err := config.Load(os.Getenv)
	if err != nil {
		return err
	}

	db, err := database.Open(cfg.MySQL)
	if err != nil {
		return err
	}
	if err := database.Migrate(db, &auth.User{}, &frames.HistoryEntry{}, &favorites.Favorite{}); err != nil {
		return err
	}
	sqlDB, err := db.DB()
	if err != nil {
		return err
	}
	defer sqlDB.Close()

	// O display é o servidor HTTP do firmware no Raspberry Pi (ADR 0007).
	disp := display.NewHTTPClient(cfg.Display.URL, cfg.Display.Token)
	framesSvc := frames.NewService(disp, frames.NewGormHistoryRepository(db), logger)

	animationsSvc := animations.NewService(disp, logger)

	tokens := auth.NewTokens([]byte(cfg.JWTSecret))
	authSvc := auth.NewService(auth.NewGormRepository(db), tokens, time.Now)

	favoritesSvc := favorites.NewService(favorites.NewGormRepository(db), framesSvc)

	gin.SetMode(gin.ReleaseMode)
	srv := &http.Server{
		Addr: ":" + cfg.Port,
		Handler: httpapi.NewRouter(logger, sqlDB, auth.Require(tokens, time.Now), httpapi.Routes{
			Public: []httpapi.Registrar{auth.NewHandler(authSvc)},
			Protected: []httpapi.Registrar{
				display.NewHandler(disp, logger),
				frames.NewHandler(framesSvc, logger),
				animations.NewHandler(animationsSvc, logger),
				favorites.NewHandler(favoritesSvc, logger),
			},
			CORSOrigin: cfg.CORSAllowedOrigin,
		}),
		ReadHeaderTimeout: 5 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	erro := make(chan error, 1)
	go func() {
		logger.Info("backend ouvindo", "addr", srv.Addr)
		erro <- srv.ListenAndServe()
	}()

	select {
	case err := <-erro:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	case <-ctx.Done():
		logger.Info("encerrando")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
}
