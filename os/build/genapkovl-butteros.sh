#!/bin/sh -e
# Builds the ButterOS overlay (config + our files) that Alpine unpacks into RAM at every boot.
HOSTNAME="$1"
[ -n "$HOSTNAME" ] || exit 1
SRC="${BUTTER_SRC:?BUTTER_SRC not set}"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
rc_add() { mkdir -p "$tmp/etc/runlevels/$2"; ln -sf "/etc/init.d/$1" "$tmp/etc/runlevels/$2/$1"; }

mkdir -p "$tmp/etc/apk" "$tmp/etc/init.d" "$tmp/etc/docker" "$tmp/etc/network" "$tmp/usr/local/bin" "$tmp/opt/butterhosting"
echo "butter-box" > "$tmp/etc/hostname"
printf 'auto lo\niface lo inet loopback\n' > "$tmp/etc/network/interfaces"   # butter-wifid runs the cable and Wi-Fi

# packages that must be installed at boot (they are on the ISO)
cat > "$tmp/etc/apk/world" <<W
alpine-base
$(cat "${BUTTER_APKS_FILE:-/dev/null}" 2>/dev/null | tr ' ' '\n' | sed '/^$/d')
W
# our files
install -m 755 "$SRC/os/butter-tui"            "$tmp/usr/local/bin/butter-tui"
install -m 755 "$SRC/os/butter-status"         "$tmp/usr/local/bin/butter-status"
install -m 755 "$SRC/os/butter-tui-lite"       "$tmp/usr/local/bin/butter-tui-lite"
install -m 755 "$SRC/os/butter-backup-setup"   "$tmp/usr/local/bin/butter-backup-setup"
install -m 755 "$SRC/os/butter-wifi"           "$tmp/usr/local/bin/butter-wifi"
install -m 755 "$SRC/os/butter-wifid"          "$tmp/usr/local/bin/butter-wifid"
install -m 755 "$SRC/os/butter-net"            "$tmp/usr/local/bin/butter-net"
install -m 755 "$SRC/os/butterwifi.initd"      "$tmp/etc/init.d/butterwifi"
mkdir -p "$tmp/usr/local/lib/butter" "$tmp/usr/lib/butter"
install -m 644 "$SRC/os/tui/tui.js" "$SRC/os/tui/data.js" "$tmp/usr/local/lib/butter/"
install -m 755 "$SRC/os/wifi-load" "$tmp/usr/lib/butter/load-wifi"
install -m 755 "$SRC/os/link-firmware" "$tmp/usr/lib/butter/link-firmware"
install -m 755 "$SRC/os/wifi-save" "$tmp/usr/lib/butter/wifi-save"
install -m 755 "$SRC/os/wifi-askpass" "$tmp/usr/lib/butter/wifi-askpass"
for d in extra extrafw; do
  if [ -n "$(ls /home/build/$d 2>/dev/null)" ]; then mkdir -p "$tmp/usr/lib/butter/$d"; cp -r /home/build/$d/. "$tmp/usr/lib/butter/$d/"; fi
done
install -m 755 "$SRC/os/butterfw.initd"        "$tmp/etc/init.d/butterfw"
install -m 755 "$SRC/os/ramsync"               "$tmp/usr/local/bin/ramsync"
install -m 755 "$SRC/os/butterhosting.initd"   "$tmp/etc/init.d/butterhosting"
install -m 755 "$SRC/os/butterramsync.initd"   "$tmp/etc/init.d/butterramsync"
install -m 755 "$SRC/os/butterpersist.initd"   "$tmp/etc/init.d/butterpersist"
install -m 755 "$SRC/os/butterweb.initd"       "$tmp/etc/init.d/butterweb"
install -m 755 "$SRC/os/butterauto.initd"      "$tmp/etc/init.d/butterauto"
install -m 755 "$SRC/os/butter-autostart"      "$tmp/usr/local/bin/butter-autostart"
install -m 755 "$SRC/os/butterfailover.initd"  "$tmp/etc/init.d/butterfailover"
[ -x /home/build/cloudflared ] && { mkdir -p "$tmp/usr/bin"; install -m 755 /home/build/cloudflared "$tmp/usr/bin/cloudflared"; }
install -m 755 "$SRC/os/butter-play"           "$tmp/usr/local/bin/butter-play"
[ -x /home/build/bore ] && { mkdir -p "$tmp/usr/bin"; install -m 755 /home/build/bore "$tmp/usr/bin/bore"; }
printf '#!/bin/sh\ncase "$1" in play) shift; exec /usr/local/bin/butter-play "$@";; install) shift; exec /usr/local/bin/butter-install "$@";; *) echo "usage: butter play [name] | butter install"; exit 1;; esac\n' > "$tmp/usr/local/bin/butter"; chmod 755 "$tmp/usr/local/bin/butter"
install -m 755 "$SRC/os/butter-install"        "$tmp/usr/local/bin/butter-install"
# a branch build must install itself, not the older public image
sed -i "s#releases/download/latest-iso/#releases/download/${BUTTER_CHANNEL:-latest-iso}/#g" "$tmp/usr/local/bin/butter-install"
install -m 644 "$SRC/os/butter.dialogrc" "$tmp/etc/butter.dialogrc"
install -m 755 "$SRC/os/serial-getty"          "$tmp/usr/local/bin/serial-getty"
mkdir -p "$tmp/opt/butterweb"; cp -r "$SRC/os/web"/. "$tmp/opt/butterweb/"; rm -rf "$tmp/opt/butterweb/cgi-bin" "$tmp/opt/butterweb/httpd.conf"
mkdir -p "$tmp/opt/butter/app"; cp -r "$SRC/app/agent.js" "$SRC/app/lib" "$tmp/opt/butter/app/"
printf 'overlay\nbr_netfilter\nveth\nnf_conntrack\nnf_nat\nxt_MASQUERADE\nxt_conntrack\niptable_nat\niptable_filter\nmousedev\nusbhid\nhid_generic\npsmouse\nevdev\ncfg80211\n' > "$tmp/etc/modules"
mkdir -p "$tmp/opt/butterhosting/hosting-api" && cp -r "$SRC/hosting-api"/. "$tmp/opt/butterhosting/hosting-api/"
rm -rf "$tmp/opt/butterhosting/hosting-api/data" "$tmp/opt/butterhosting/data" 2>/dev/null || true
# classic overlay2 image store: the newer containerd store also keeps every compressed layer, which here means in RAM
printf '{"features":{"containerd-snapshotter":false}}\n' > "$tmp/etc/docker/daemon.json"
# settings file (empty values; filled in from the console menu)
printf 'WORLD_DIR=/ram/butter/worlds\nDATA_DIR=/ram/butter/data\nBACKUP_DIR=/media/butter/butter-backup\n' > "$tmp/etc/butterhosting.env"
chmod 600 "$tmp/etc/butterhosting.env"
# the main screen is the ButterOS menu
cat > "$tmp/etc/inittab" <<'I'
::sysinit:/sbin/openrc sysinit
::sysinit:/sbin/openrc boot
::wait:/sbin/openrc default
tty1::respawn:/sbin/getty -n -l /usr/local/bin/butter-status 38400 tty1
tty2::respawn:/sbin/getty 38400 tty2
ttyS0::respawn:/usr/local/bin/serial-getty
::ctrlaltdel:/sbin/reboot
::shutdown:/sbin/openrc shutdown
I
for s in devfs dmesg mdev hwdrivers modloop; do rc_add $s sysinit; done
for s in cgroups modules sysctl hostname bootmisc butterwifi networking syslog chronyd butterpersist butterramsync; do rc_add $s boot; done
# udev gives reliable hotplug names for USB/PCI network adapters, so switch the hotplug manager from mdev to udev
cat > "$tmp/etc/init.d/mdev" <<'MD'
#!/sbin/openrc-run
description="(replaced by udev on ButterOS)"
start() { return 0; }
MD
chmod 755 "$tmp/etc/init.d/mdev"
rc_add udev sysinit; rc_add udev-trigger sysinit; rc_add udev-settle sysinit; rc_add udev-postmount default
cat > "$tmp/etc/init.d/butterslim" <<'SL'
#!/sbin/openrc-run
description="Free RAM: remove docker plugins and docs this box never uses (the root filesystem lives in RAM)"
start() { rm -rf /usr/libexec/docker/cli-plugins /usr/share/man /usr/share/doc /usr/share/bash-completion /usr/share/zsh /usr/share/fish /usr/share/info; return 0; }
SL
chmod 755 "$tmp/etc/init.d/butterslim"; rc_add butterslim boot
rc_add butterfw sysinit
for s in docker butterhosting butterfailover butterweb butterauto acpid; do rc_add $s default; done
for s in mount-ro killprocs savecache; do rc_add $s shutdown; done
tar -c -C "$tmp" . | gzip -9n > "$HOSTNAME.apkovl.tar.gz"
