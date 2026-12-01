// Butter Phone server: a small Bedrock Edition server (Dragonfly) tuned for a phone.
// Settings come from environment variables set by the Android app.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"os"
	"runtime"
	"strconv"
	"strings"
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
	go serveStats(srv, uc.Server.Name)
	srv.CloseOnProgramEnd()
	log.Info("Butter Phone server starting", "address", uc.Network.Address)
	srv.Listen()
	for range srv.Accept() {
	}
}

var started = time.Now()

// rssMB reads the real resident memory of this process from /proc, which is what the phone actually spends.
func rssMB() float64 {
	f, err := os.Open("/proc/self/status")
	if err != nil {
		return 0
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		if strings.HasPrefix(sc.Text(), "VmRSS:") {
			fs := strings.Fields(sc.Text())
			if len(fs) >= 2 {
				kb, _ := strconv.ParseFloat(fs[1], 64)
				return kb / 1024
			}
		}
	}
	return 0
}

// serveStats gives the Android app a tiny local status page: players, memory and uptime.
func serveStats(srv *server.Server, name string) {
	http.HandleFunc("/stats", func(w http.ResponseWriter, r *http.Request) {
		var m runtime.MemStats
		runtime.ReadMemStats(&m)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{
			"name": name, "players": srv.PlayerCount(), "max": srv.MaxPlayerCount(),
			"rss_mb": rssMB(), "heap_mb": float64(m.HeapAlloc) / 1048576, "uptime_s": int(time.Since(started).Seconds()),
		})
	})
	_ = http.ListenAndServe("127.0.0.1:19133", nil)
}
