#!/usr/bin/env bash
# Turns a fresh Ubuntu Server (or Lubuntu/Debian) install into ButterOS: Docker, the ButterOS dashboard on port 80,
# a console screen that shows the web address, and no sleeping when a laptop lid is closed.
#   curl -fsSL https://raw.githubusercontent.com/alamarahuq-max/Butterhosting/main/os/ubuntu/butter-ubuntu-install.sh | sudo bash
# Flags (after `bash -s --`): --yes (no questions)  --no-docker (Docker is already set up)  --remove (undo everything this script added)
# Env: BUTTER_SRC=<local checkout> copies files from there instead of downloading.
set -eu
REPO=alamarahuq-max/Butterhosting; TARBALL="https://github.com/$REPO/archive/refs/heads/main.tar.gz"
NODOCKER=0; REMOVE=0
for a in "$@"; do case "$a" in --yes|-y) ;; --no-docker) NODOCKER=1;; --remove) REMOVE=1;; -h|--help) sed -n 2,6p "$0"; exit 0;; *) echo "butteros: unknown option $a" >&2; exit 2;; esac; done
Y=$'\033[1;33m'; R=$'\033[1;31m'; G=$'\033[1;32m'; Z=$'\033[0m'
say() { printf '%s\n' "${Y}butteros${Z} $*"; }
die() { printf '%s\n' "${R}butteros: $*${Z}" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
[ "$(id -u)" = 0 ] || die "Run this as root: put sudo before bash."
have systemctl || die "This needs systemd (Ubuntu Server, Lubuntu, Debian)."
APP=/opt/butteros; DATA=/var/lib/butteros

if [ "$REMOVE" = 1 ]; then
  say "Removing ButterOS (your worlds in $DATA are kept)."
  systemctl disable --now butteros.service butteros-banner.timer butteros-banner.service 2>/dev/null || true
  rm -f /etc/systemd/system/butteros.service /etc/systemd/system/butteros-banner.service /etc/systemd/system/butteros-banner.timer /usr/local/bin/butter /usr/local/bin/butteros-banner /etc/systemd/logind.conf.d/90-butteros.conf
  [ -f /etc/issue.butteros-orig ] && mv /etc/issue.butteros-orig /etc/issue
  rm -rf "$APP"; systemctl daemon-reload; say "${G}Removed.${Z}"; exit 0
fi

# ---------- packages ----------
have apt-get || die "apt-get not found. This script is for Ubuntu and Debian."
export DEBIAN_FRONTEND=noninteractive
say "Installing packages."
apt-get update -qq
apt-get install -y -qq curl ca-certificates tar >/dev/null
if [ "$NODOCKER" = 0 ] && ! have docker; then apt-get install -y -qq docker.io >/dev/null || die "Could not install Docker."; fi
systemctl enable --now docker >/dev/null 2>&1 || true
node_ok() { have node && [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 18 ]; }
if ! node_ok; then
  apt-get install -y -qq nodejs >/dev/null 2>&1 || true
fi
if ! node_ok; then
  say "The Ubuntu package is too old. Downloading the official Node.js into $APP/node."
  case "$(uname -m)" in x86_64|amd64) NA=x64;; aarch64|arm64) NA=arm64;; *) die "No Node.js build for $(uname -m).";; esac
  V=$(curl -fsSL https://nodejs.org/dist/index.json | tr '{' '\n' | grep '"lts":"' | head -1 | sed -n 's/.*"version":"\(v[0-9.]*\)".*/\1/p'); [ -n "$V" ] || V=v22.12.0
  mkdir -p "$APP/node" && curl -fsSL "https://nodejs.org/dist/$V/node-$V-linux-$NA.tar.gz" | tar -xz -C "$APP/node" --strip-components=1 || die "Could not download Node.js."
  ln -sf "$APP/node/bin/node" /usr/local/bin/node
fi
node_ok || die "Node.js 18 or newer is still missing."
say "Node.js $(node -v) ok"

# ---------- files ----------
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; mkdir -p "$TMP/src"
if [ -n "${BUTTER_SRC:-}" ]; then cp -R "$BUTTER_SRC/app" "$BUTTER_SRC/os" "$TMP/src/" || die "BUTTER_SRC has no app/ and os/"
else say "Downloading ButterOS."; curl -fsSL "$TARBALL" -o "$TMP/b.tgz" || die "Download failed (no internet, or GitHub is down)."
  tar -xzf "$TMP/b.tgz" -C "$TMP" && mv "$TMP"/Butterhosting-*/app "$TMP"/Butterhosting-*/os "$TMP/src/" || die "The download was not what I expected."; fi
keep=""; [ -d "$APP/node" ] && { keep="$TMP/node"; mv "$APP/node" "$keep"; }
rm -rf "$APP"; mkdir -p "$APP/os" "$DATA"
cp -R "$TMP/src/app" "$APP/app"; cp -R "$TMP/src/os/web" "$TMP/src/os/tui" "$APP/os/"
install -m 755 "$TMP/src/os/ubuntu/butteros-banner" /usr/local/bin/butteros-banner
rm -rf "$APP/os/web/cgi-bin" "$APP/os/web/httpd.conf"; chmod +x "$APP/app/bin/butter"
[ -n "$keep" ] && mv "$keep" "$APP/node"
printf '#!/bin/sh\nexec node "%s/app/bin/butter" "$@"\n' "$APP" > /usr/local/bin/butter; chmod +x /usr/local/bin/butter

# ---------- services ----------
cat > /etc/systemd/system/butteros.service <<UNIT
[Unit]
Description=ButterOS dashboard and Minecraft server manager
After=network-online.target docker.service
Wants=network-online.target docker.service
[Service]
Environment=BUTTER_HOME=$DATA BUTTER_PORT=80 BUTTER_BIND=0.0.0.0 BUTTER_WEB=$APP/os/web
ExecStart=$(command -v node) $APP/app/agent.js
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/butteros-banner.service <<UNIT
[Unit]
Description=Show the ButterOS web address on the console
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/bin/butteros-banner
UNIT
cat > /etc/systemd/system/butteros-banner.timer <<UNIT
[Unit]
Description=Keep the ButterOS console address up to date
[Timer]
OnBootSec=5
OnUnitActiveSec=30
[Install]
WantedBy=timers.target
UNIT
# a closed laptop lid or an idle screen must not stop the servers
mkdir -p /etc/systemd/logind.conf.d
printf '[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\nHandleLidSwitchDocked=ignore\nIdleAction=ignore\n' > /etc/systemd/logind.conf.d/90-butteros.conf
[ -f /etc/issue.butteros-orig ] || cp /etc/issue /etc/issue.butteros-orig
systemctl daemon-reload
systemctl enable --now butteros.service butteros-banner.timer >/dev/null 2>&1
systemctl kill -s HUP systemd-logind 2>/dev/null || true
/usr/local/bin/butteros-banner || true

IP=$(ip -4 -o addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1 | head -1)
say "${G}ButterOS is running.${Z} Open http://${IP:-this-machine} on your phone or laptop."
