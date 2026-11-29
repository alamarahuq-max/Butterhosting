// Butter Phone server: a small Bedrock Edition server (Dragonfly) tuned for a phone.
// Settings come from environment variables set by the Android app.
package main

import (
	"context"
	"log/slog"
	"net"
	"os"
	"strconv"
	"time"

	"github.com/df-mc/dragonfly/server"
	"github.com/df-mc/dragonfly/server/player/chat"
)

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func main() {
	// Android has no /etc/resolv.conf, so the Go resolver needs a fixed DNS server (used for Xbox sign-in).
	net.DefaultResolver = &net.Resolver{PreferGo: true, Dial: func(ctx context.Context, network, _ string) (net.Conn, error) {
		d := net.Dialer{Timeout: 3 * time.Second}
		return d.DialContext(ctx, "udp", "1.1.1.1:53")
	}}

	log := slog.New(slog.NewTextHandler(os.Stdout, nil))
	chat.Global.Subscribe(chat.StdoutSubscriber{})

	uc := server.DefaultConfig()
	uc.Network.Address = ":" + env("BUTTER_PORT", "19132")
	uc.Server.Name = env("BUTTER_NAME", "Butter Phone")
	if n, err := strconv.Atoi(env("BUTTER_MAX_PLAYERS", "8")); err == nil {
		uc.Players.MaxCount = n
	}
	if r, err := strconv.Atoi(env("BUTTER_RADIUS", "6")); err == nil {
		uc.Players.MaximumChunkRadius = r
	}
	uc.Server.AuthEnabled = env("BUTTER_AUTH", "1") == "1"

	conf, err := uc.Config(log)
	if err != nil {
		log.Error("config", "err", err)
		os.Exit(1)
	}
	srv := conf.New()
	srv.CloseOnProgramEnd()
	log.Info("Butter Phone server starting", "address", uc.Network.Address)
	srv.Listen()
	for range srv.Accept() {
	}
}
