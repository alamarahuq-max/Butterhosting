#!/bin/sh
# Builds ButterOS.iso on Debian 12 (bookworm) with live-build: Debian's own kernel and the full non-free-firmware set
# (so every Wi-Fi card Debian supports works), Docker, the ButterOS dashboard and a console that shows the web address.
# Run inside a privileged debian:bookworm container:  SRC=/src OUT=/out sh /src/os/debian/build.sh
set -eu
SRC=${SRC:-/src}; OUT=${OUT:-/out}; W=/work
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq live-build debootstrap squashfs-tools xorriso mtools dosfstools isolinux syslinux syslinux-common grub-pc-bin grub-efi-amd64-bin ca-certificates git >/dev/null
rm -rf "$W"; mkdir -p "$W" "$OUT"; cd "$W"
cp -R "$SRC/os/debian/config" ./config
# ButterOS itself goes into the image
inc=config/includes.chroot; mkdir -p "$inc/opt/butteros/os" "$inc/var/lib/butteros" "$inc/usr/local/bin"
cp -R "$SRC/app" "$inc/opt/butteros/app"; cp -R "$SRC/os/web" "$SRC/os/tui" "$inc/opt/butteros/os/"
rm -rf "$inc/opt/butteros/os/web/cgi-bin" "$inc/opt/butteros/os/web/httpd.conf"
printf '#!/bin/sh\nexec node /opt/butteros/app/bin/butter "$@"\n' > "$inc/usr/local/bin/butter"
chmod +x "$inc/usr/local/bin/"* "$inc/opt/butteros/app/bin/butter" config/hooks/live/*.chroot
lb config noauto \
  --mode debian --distribution bookworm --architectures amd64 --linux-flavours amd64 \
  --archive-areas "main contrib non-free non-free-firmware" \
  --binary-images iso-hybrid --bootloaders "syslinux,grub-efi" \
  --debian-installer live --debian-installer-gui false \
  --bootappend-live "boot=live components hostname=butter-box username=butter noautologin console=tty0 console=ttyS0,115200 systemd.show_status=1" \
  --iso-application ButterOS --iso-publisher ButterHosting --iso-volume ButterOS \
  --apt-recommends false --security true --updates true --memtest none
lb build 2>&1 | tail -n 4000 > "$OUT/live-build.log" || { tail -60 "$OUT/live-build.log"; exit 1; }
tail -5 "$OUT/live-build.log"
ISO=$(ls -1 *.iso | head -1); [ -n "$ISO" ] || { echo "no ISO produced"; exit 1; }
mv "$ISO" "$OUT/ButterOS.iso"; ls -l "$OUT"
