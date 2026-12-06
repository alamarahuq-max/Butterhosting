# ButterOS end-to-end test

KVM acceleration: True

- PASS **ISO boots straight into ButterOS with no boot menu (BIOS, shell on serial)** 
- PASS **RAM-only: root is tmpfs/ramfs, nothing mounted from a disk** 
- PASS **Docker engine runs** — docker info 2>&1 | grep -E 'Storage Driver|Cgroup|Server Version'; echo __E" | "ND1796535496528__$? |  Server Version: 29.9.3 |  Storage Driver: overlay2 |  Cgroup Driver: cgroupfs |  Cgroup Version: 2 | 
- PASS **Local web page answers (status JSON)** — {"ok": true, "mem": {"total": 3919, "avail": 3190, "os": 729, "servers": 0, "worlds": 0}, "servers": [], "ip": "10.0.2.15", "temps": [], "temp": null, "cpu": 0, "net_rx": 0, "net_tx": 0, "uptime": 22,
- PASS **Local web page serves the UI** 
- PASS **Web agent RSS under 80 MB** — 55 MB
- PASS **Status reports engine ok and capacity advice** — ok
- PASS **Version list API: Java releases and Bedrock choices** — 103 java versions, online=True
- PASS **Old Java versions are offered (1.8.9, 1.12.2, 1.16.5)** 
- PASS **Home screen (monospace terminal UI) renders** — UTTER_DEMO=1 BUTTER_SNAPSHOT=ansi COLS=110 ROWS=34 node /usr/local/lib/butt er/tui.js | sed 's/\x1b\[[0-9;]*[mHK]//g' | grep -c -E 'SERVERS|new server|machi ne'; echo __E""ND1796535497881__$? 3 
- PASS **Console font tools and the big Terminus fonts are present (screen is readable on HD displays)** — command -v setfont >/dev/null && echo SF"_"YES; echo FN"_"$(ls /usr/share/co nsolefonts/ | grep -c -E 'ter-v(22|24|28|32)b'); echo __E""ND1796535499010__$? SF_YES FN_4 
- PASS **Text HUD fallback renders** — r/local/lib/butt
er/tui.js | head -3 | wc -l; echo __E""ND1796535500054__$?
3
- PASS **Wi-Fi tool scripts are valid** — OK; sh -n /usr/lib/butter/load
-wifi && echo LW"_"OK; echo __E""ND1796535501177__$?
SYN_OK
LW_OK
- PASS **butter-wifid brings the cable up by itself (address and default route, no NetworkManager)** —  route | grep -q default && break; sleep 2; done;
 pgrep -f butter-wifid >/dev/null && echo WIFID"_"UP; ip route | head -2; echo _
_E""ND1796535502217__$?
WIFID_UP
default via 10.0.2.2 dev eth0  metric 202 
10.0.2.0/24 dev eth0 scope link  src 10.0.2.15
- PASS **Wi-Fi tools are in the image (iw, wpa_supplicant, dialog, butter-wifi, hot-plug daemon) and Realtek firmware** — dhcpc; do command -v $x >/dev/null && echo OK"_"$x || echo MISSING"_"$x; done;  echo FW"_"$(ls /lib/firmware/rtlwifi/ 2>/dev/null | grep -c 8188eufw); echo __E ""ND1796535503268__$? OK_iw OK_wpa_supplicant OK_butter-wifi OK_butter-wifid OK_butter-net OK_rfkill OK_dialog OK_udhcpc FW_1 
- PASS **All Wi-Fi firmware is visible (Intel, Qualcomm, MediaTek, Realtek, Broadcom, regulatory database)** — rmware/ath11k /lib/firmware/mediatek /lib/firmware/rtw88 /l ib/firmware/rtw89 /lib/firmware/brcm /lib/firmware/rtlwifi/rtl8188eufw* /lib/fir mware/regulatory.db*; do [ -e "$f" ] || echo MISS"_"$f; done; echo N"_"$(find -L  /lib/firmware -type f | wc -l); echo __E""ND1796535504333__$? N_3659 
- PASS **Wi-Fi drivers for the common chip families are present, and usb_modeswitch** — ath10k_pci ath11k_pci ath12k mt7921e mt7921u m t7601u rtw88_8821au rtw88_8812au rtw88_8822bu rtw89_8852be rtw89_8852bu rtl8xxxu  brcmfmac brcmsmac b43 mwifiex_pcie; do modinfo $m >/dev/null 2>&1 || echo NOMOD "_"$m; done; command -v usb_modeswitch >/dev/null && echo MS"_"OK; ls /usr/lib/b utter/extra; echo __E""ND1796535505446__$? MS_OK [0;0maic8800_fdrv.ko[m  [0;0maic_load_fw.ko[m 
- PASS **Extra AIC8800 driver loads into this kernel** — ts 6.18.66-0-lts AIC_LOADS [   31.624098] ** the kernel, report this immediately to your vendor!  ** [   31.624099] **                                                      ** [   31.624099] **   NOTICE NOTICE NOTICE NOTICE NOTICE NOTICE NOTICE   ** [   31.624099] ********************************************************** [   31.629263] usbcore: registered new interface driver aic8800_fdrv 
- PASS **Hot-plug works: a Wi-Fi adapter that appears after boot is noticed by the daemon** — ep -q 'wifi adapt er ready' /var/log/butter-wifid.log 2>/dev/null && break; sleep 1; done; grep 'a dapter ready' /var/log/butter-wifid.log | tail -2; iw dev 2>&1 | head -3; echo _ _E""ND1796535507885__$? WIFID_RUNNING 05:38:27 wifi adapter ready: wlan0 phy#0 	Interface wlan0 		ifindex 4 
- PASS **butter-net sees the Wi-Fi adapter and reports status as JSON** — butter-net status; butter-net scan | head -c 200; echo __E""ND1796535509992_
_$?
{"ok":true,"ip":"10.0.2.15","wired":true,"wifi_adapter":true,"wifi_iface":"wlan0","ssid":"","saved":false}
{"ok":true,"networks":[]}
- PASS **butter-net doctor prints a hardware report** — butter-net doctor | grep -c '^=='; echo __E""ND1796535530898__$?
8
- PASS **Plain tty1 status screen shows name, network, status and address** — twork[0m   Cable
  [2;37mStatus[0m    [1;32mConnected[0m
  [2;37mOpen[0m      [1;37mhttp://10.0.2.15[0m
  [2;37mOpen that address on your phone or laptop to set up and manage servers.[0m
- PASS **Create Java server via web API** — {'ok': True, 'port': 25565, 'join': {'ok': True, 'join': 'bore.pub:7835'}}
- PASS **Java (Paper) server finished starting (log says Done)** — tomicHelper (file:/data/plugins/floodgate-spigot.jar)
WARNING: Please consider reporting this to the maintainers of class org.geysermc.floodgate.shadow.com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper
WARNING: sun.misc.Unsafe::objectFieldOffset will be removed in a future release

- PASS **Phones: Geyser's NetherNet signaling answers on TCP port 19132** — 96__$?
Connecting to 127.0.0.1:19132 (127.0.0.1:19132)
  HTTP/1.1 404 Not Found
wget: server returned error: HTTP/1.1 404 Not Found
---
[05:39:52 INFO]: [Geyser-Spigot] Built-in signaling started on http://0.0.0.0:19132
[05:39:52 INFO]: [Geyser-Spigot] Done (3.708s)! Run /geyser help for help!
- PASS **Java server answers a real Minecraft status ping** — {"description": "A Minecraft Server", "players": {"max": 20, "online": 0}, "version": {"name": "Paper 26.3", "protocol": 777}, "enforcesSecureChat": true}
- PASS **Local tab: player list works (nobody online)** — {'ok': True, 'players': []}
- PASS **Local tab: kick command reaches the server** — {'ok': True}
- PASS **Plugin install refuses links outside the allowed sites** — {'ok': False, 'error': 'Use a direct .jar link from Modrinth, Hangar or GitHub'}
- PASS **Plugin list works** — {'ok': True, 'plugins': ['Geyser-Spigot.jar', 'floodgate-spigot.jar']}
- PASS **Create with 'free internet link' produced a join address** — bore.pub:7835
- FAIL **Friend on the internet can reach the server through the join link** — [Errno 101] Network is unreachable
- PASS **Console: a command typed on the web page runs on the server** — wget -q -O- 'http://127.0.0.1/cgi-bin/api?a=cmd&n=test-java&c=list'; echo __
E""ND1796535624034__$?
{"ok":true,"out":"There are 0 of a max of 20 players online: \n"}
- PASS **Upload: a .jar sent from the web page lands in the server's plugins folder** — tp://127.0.0.1/cgi-bin/api?a=upload&n=test-java&f=t-up.jar'; echo; ls -l /ram
/butter/worlds/test-java/plugins/ | grep -c t-up.jar; echo __E""ND1796535625165_
_$?
{"ok":true,"file":"t-up.jar"}
1
- PASS **Upload: refuses non-.jar files** — i?a=upload&n=test-java&f=x.txt' --po
st-data=hi; echo __E""ND1796535626757__$?
{"ok":false,"error":"Only .jar files"}
- PASS **Cracked mode: turning it on sets online-mode=false** — -E '^(online-mode|enforce-secure-profile)' /ram/butter/worlds/test-java/ser
ver.properties; echo __E""ND1796535647847__$?
{"ok":true,"cracked":true}
enforce-secure-profile=false
online-mode=false
- PASS **Cracked mode: status reports it** — True
- PASS **Cracked mode: turning it off restores online-mode=true** —  echo; 
grep -E '^online-mode' /ram/butter/worlds/test-java/server.properties; echo __E"
"ND1796535690415__$?
{"ok":true,"cracked":false}
online-mode=true
- PASS **Delete the Java server (frees RAM)** 
- PASS **Create Vanilla 1.16.5 server (old Java version)** — {'ok': True, 'port': 25565, 'join': {'ok': True, 'join': 'bore.pub:7835'}}
- PASS **Vanilla 1.16.5 finished starting** —  thread/INFO]: Time elapsed: 17836 ms
[05:42:53] [Server thread/INFO]: Done (21.834s)! For help, type "help"
[05:42:53] [Server thread/INFO]: Starting remote control listener
[05:42:53] [Server thread/INFO]: Thread RCON Listener started
[05:42:53] [Server thread/INFO]: RCON running on 0.0.0.0:25575

- PASS **Vanilla 1.16.5 answers a real status ping and reports 1.16.5** — {"description": {"text": "A Minecraft Server"}, "players": {"max": 20, "online": 0}, "version": {"name": "1.16.5", "protocol": 754}}
- PASS **Status shows the chosen flavor and version** — {"name": "old-java", "container": "bw-old-java", "state": "running", "type": "java", "flavor": "vanilla", "version": "1.16.5", "port": 25565, "bedrock_port": null, "join": "bore.pub:7835", "cracked": false, "players": 0, "ram": 1298, "cpu": 148.81, "motd": "A Minecraft Server", "max_players": 20, "auto_restart": true, "mem_limit": 1024, "commercial": false, "owner": ""}
- PASS **Create Bedrock server test-bed via web API** — {'ok': True, 'port': 19132, 'join': None}
- PASS **Bedrock test-bed finished starting (log says Server started)** — /12/06 05:43:14 Setting allow-list to false in server.properties
2026/12/06 05:43:14 Setting server-portv6 to 29132 in server.properties
2026/12/06 05:43:14 Setting server-ip to  in server.properties

- PASS **Create Bedrock server test-bed2 via web API** — {'ok': True, 'port': 19133, 'join': None}
- PASS **Bedrock test-bed2 finished starting (log says Server started)** — 12/06 05:43:24 Setting server-port to 19133 in server.properties
2026/12/06 05:43:24 Setting server-portv6 to 29133 in server.properties
2026/12/06 05:43:24 Setting server-ip to  in server.properties

- PASS **Bedrock allow-list is off (friends can join)** —  /ram/butter/worlds/test-bed/server.prope
rties; echo __E""ND1796535811994__$?
server-name=test-bed
allow-list=false
- PASS **Bedrock registered with Mojang's NetherNet signaling (what 26.60+ phones use; RakNet is retired)** — ['[2026-12-06 05:43:14:715 INFO] Contents of server.properties: {"allow-cheats":"false","allow-inbound-script-debugging":"false","allow-list":"false","allow-outbound-script-debugging":"false","block-network-ids-are-hashes":"true","chat-restriction":"None","client-side-chunk-generation-enabled":"true","compression-algorithm":"zlib","compression-threshold":"1","content-log-console-output-enabled":"f
- PASS **Refuses a 3rd server in live mode** — Not enough free memory: this server needs about 700 MB (estimate) and 300 MB must stay free
- PASS **Rejects an invalid name** — Slow down a moment
- PASS **Stop works** 
- PASS **Stopped server shows as not running** — exited
- PASS **Start works** 
- PASS **Delete works** 
- PASS **Web page screenshots taken** 
- PASS **cloudflared is in the image** — cloudflared --version 2>&1 | head -1; echo __E""ND1796535834168__$?
cloudflared
- PASS **Tunnel comes up and its address is stored (address not printed)** 
- PASS **API in device role is on standby (does not take over while primary is fine)** — wget -qO- http://127.0.0.1:8080/health; echo __E""ND1796535844279__$?
{"ok":true,"standby":true,"failover":"standby"}
- FAIL **Device registered itself in the private registry (with a tunnel address, not shown)** — fields: ['active', 'geo', 'id', 'servers', 'ts', 'url', 'wallet']
- PASS **Installer present and target disk visible** — which butter-install && ls /dev/vda; echo __E""ND1796535951805__$? /usr/local/bin/butter-install [1;35m/dev/vda[m 
- PASS **Installer downloads, verifies checksum and writes the disk** — 1M      0   00:02   00:02         277.9M100 649.3M 100 649.3M   0      0 277.1M      0   00:02   00:02         277.9M
Checksum OK. Writing to /dev/vda ...
680853504 bytes (649.3MB) copied, 4.082148 seconds, 159.1MB/s
Verified. ButterOS is installed on /dev/vda. Remove the USB stick and reboot.

- PASS **Installer refuses the disk the system booted from** — ButterOS.iso butter-install --disk /d
ev/sr0 --yes 2>&1 | tail -2; echo __E""ND1796535974456__$?
/dev/sr0 is in use

- PASS **Boots from the internal disk after install (no USB/CD)** 
- PASS **Installed system is ButterOS** — butter-box app.css core.js index.html 
- PASS **DualBoot A: test disk with GRUB on ext4 created** — 88952211-2d75-474d-87b0-0e2a98b295cb
Installing for i386-pc platform.
Installation finished. No error reported.

- PASS **DualBoot A: Linux installer copies ISO + boot files and writes the GRUB entry** — butter-dualboot-linux.sh --remove
/dev/loop0p1    2.9G  844M  1.9G  31% /mnt/a
menuentry "ButterOS (Minecraft hosting)" --class os {
	insmod part_gpt
	insmod part_msdos
	insmod ext2
	insmod xfs
	search --no-floppy --fs-uuid --set=butterboot 88952211-2d75-474d-87b0-0e2a98b295cb
	linux ($butterboot)/boot/butteros/vmlinuz-lts butter_iso=UUID=88952211-2d75-474d-87b0-0e2a98b295cb:/butteros/ButterOS.iso
- PASS **DualBoot A: ButterOS boots from the ISO file on the ext4 disk (BIOS)** — 
~ # [6n
~ # stty -echo cols 500 2>/dev/null
~ # ~ # SHELL_READY
~ # 
- PASS **DualBoot A: the ISO is loop-mounted and the web agent answers** — butter_iso=UUID=88952211-2d75-474d-87b0-0e2a98b295cb:/butteros/ButterOS.iso 2 butter-box {"ok":true}
- PASS **DualBoot B: test disk with an EFI partition and an NTFS partition created** — he number of heads was not specified for /dev/loop0p2 and it could not be obtained automatically.  It has been set to 0.
To boot from a device, Windows needs the 'partition start sector', the 'sectors per track' and the 'number of heads' to be set.
Windows will not be able to boot from this device.

- PASS **DualBoot B: boot files placed on the EFI partition and the ISO on the NTFS drive** — root 688128 Dec  6 05:47 BOOTX64.EFI

/mnt/e/EFI/ButterOS:
total 193620
drwxr-xr-x 2 root root       512 Dec  6 05:47 .
drwxr-xr-x 4 root root       512 Dec  6 05:47 ..
-rwxr-xr-x 1 root root       283 Dec  6 05:47 grub.cfg
-rwxr-xr-x 1 root root    688128 Dec  6 05:47 grubx64.efi
-rwxr-xr-x 1 root root 182950974 Dec  6 05:47 initramfs-lts
-rwxr-xr-x 1 root root  14628352 Dec  6 05:47 vmlinuz-lts

- PASS **DualBoot B: ButterOS boots (UEFI) from the ISO file on the NTFS drive** — [2J[001;001H[=3h[2J[001;001H[2J[001;001H[8;056;240t[2J[001;001H[2J[001;001H[=3h[2J[001;001H[2J[001;001H[8;042;160t[2J[001;001HBdsDxe: loading Boot0002 "UEFI Misc Device" from PciRoot(0x0)/Pci(0x4,0x0)
BdsDxe: starting Boot0002 "UEFI Misc Device" from PciRoot
~ # [6n
~ # stty -echo cols 500 2>/dev/null
~ # ~ # SHELL_READY
~ # 
- PASS **DualBoot B: NTFS read, ISO loop-mounted, web agent answers** — /ButterOS/ButterOS.iso /dev/vda2 on /media/hostdisk type ntfs (ro,relatime,uid=0,gid=0,iocharset=utf8) /media/hostdisk/ButterOS/ButterOS.iso on /media/butteriso type iso9660 (ro,relatime,nojoli /media/butteriso/boot/modloop-lts on /.modloop type squashfs (ro,relatime,errors=continue) {"ok":true}
- PASS **ISO is a hybrid image (MBR boot signature 55aa, so it works written raw to a USB stick)** — out/ButterOS.iso: ISO 9660 CD-ROM filesystem data (DOS/MBR boot sector) 'alpine-butteros butteros x86_64' (bootable) 55aa
- PASS **USB stick boot (BIOS): ButterOS starts from the raw ISO on a USB disk** — tmpfs on / type tmpfs (rw,relatime,mode=755,inode64) BOOT_IMAGE=/boot/vmlinuz-lts modules=loop,squashfs,sd-mod,usb-storage  usbcore.autosuspend=-1 butter=live initrd=/boot/i /dev/sda /dev/sda1 
- PASS **USB stick boot (UEFI): ButterOS starts from the raw ISO on a USB disk** — mount | grep -E '^(tmpfs|rootfs|none) on / ' | head -1; cat /proc/cmdline |  cut -c1-120; ls /dev/sd* 2>/dev/null | head -2; echo __E""ND1796536192521__$? tmpfs on / type tmpfs (rw,relatime,mode=755,inode64) BOOT_IMAGE=/boot/vmlinuz-lts modules=loop,squashfs,sd-mod,usb-storage usbcore.autosuspend=-1 butter=live /dev/sda /dev/sda1 

Idle:
```
cat /etc/hostname; uname -r; free -m | sed -n 2p; echo __E""ND1796535493405_
_$?
butter-box
6.18.66-0-lts
Mem:           3919         162        2911         360         846        3190

```
Status after Java:
```
{"mem": {"total": 3919, "avail": 411, "os": 1736, "servers": 1772, "worlds": 0}, "web_rss_mb": 71, "capacity": {"java_need": 1536, "bedrock_need": 700, "keep_free": 300, "java_fits": false, "bedrock_fits": false, "estimate": true}}
```
Status after 2 Bedrock:
```
{"mem": {"total": 3919, "avail": 997, "os": 1869, "servers": 1053, "worlds": 0}, "web_rss_mb": 74, "capacity": {"java_need": 1536, "bedrock_need": 700, "keep_free": 300, "java_fits": false, "bedrock_fits": false, "estimate": true}, "servers": [{"name": "test-bed2", "container": "bw-test-bed2", "state": "running", "type": "bedrock", "flavor": "bedrock", "version": "LATEST", "port": 19133, "bedrock_port": 19133, "join": null, "cracked": false, "players": null, "ram": 529, "cpu": 0.56, "motd": "", "max_players": 10, "auto_restart": true, "mem_limit": 1536, "commercial": false, "owner": ""}, {"name": "test-bed", "container": "bw-test-bed", "state": "running", "type": "bedrock", "flavor": "bedrock", "version": "LATEST", "port": 19132, "bedrock_port": 19132, "join": null, "cracked": false, "players": null, "ram": 524, "cpu": 0.61, "motd": "", "max_players": 10, "auto_restart": true, "mem_limit": 1536, "commercial": false, "owner": ""}]}
```
DualBoot A installer output:
```
Done. Restart and pick "ButterOS (Minecraft hosting)" in the boot menu. To undo: sudo sh /home/runner/work/Butterhosting/Butterhosting/os/dualboot/butter-dualboot-linux.sh --remove
/dev/loop0p1    2.9G  844M  1.9G  31% /mnt/a
menuentry "ButterOS (Minecraft hosting)" --class os {
	insmod part_gpt
	insmod part_msdos
	insmod ext2
	insmod xfs
	search --no-floppy --fs-uuid --set=butterboot 88952211-2d75-474d-87b0-0e2a98b295cb
	linux ($butterboot)/boot/butteros/vmlinuz-lts butter_iso=UUID=88952211-2d75-474d-87b0-0e2a98b295cb:/butteros/ButterOS.iso modules=loop,squashfs,sd-mod,usb-storage quiet
	initrd ($butterboot)/boot/butteros/initramfs-lts
}

```
NTFS id as read by blkid: 5A78C801000347FF