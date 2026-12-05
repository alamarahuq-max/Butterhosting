# ButterOS end-to-end test

KVM acceleration: True

- PASS **ISO boots straight into ButterOS with no boot menu (BIOS, shell on serial)** 
- PASS **RAM-only: root is tmpfs/ramfs, nothing mounted from a disk** 
- PASS **Docker engine runs** — docker info 2>&1 | grep -E 'Storage Driver|Cgroup|Server Version'; echo __E" | "ND1796469448489__$? |  Server Version: 29.9.3 |  Storage Driver: overlay2 |  Cgroup Driver: cgroupfs |  Cgroup Version: 2 | 
- PASS **Local web page answers (status JSON)** — {"ok": true, "mem": {"total": 3920, "avail": 3176, "os": 744, "servers": 0, "worlds": 0}, "servers": [], "ip": "10.0.2.15", "temps": [], "temp": null, "cpu": 0, "net_rx": 0, "net_tx": 0, "uptime": 24,
- PASS **Local web page serves the UI** 
- PASS **Web agent RSS under 80 MB** — 54.8 MB
- PASS **Status reports engine ok and capacity advice** — ok
- PASS **Version list API: Java releases and Bedrock choices** — 103 java versions, online=True
- PASS **Old Java versions are offered (1.8.9, 1.12.2, 1.16.5)** 
- PASS **Home screen (monospace terminal UI) renders** — UTTER_DEMO=1 BUTTER_SNAPSHOT=ansi COLS=110 ROWS=34 node /usr/local/lib/butt er/tui.js | sed 's/\x1b\[[0-9;]*[mHK]//g' | grep -c -E 'SERVERS|new server|machi ne'; echo __E""ND1796469449817__$? 3 
- PASS **Console font tools and the big Terminus fonts are present (screen is readable on HD displays)** — command -v setfont >/dev/null && echo SF"_"YES; echo FN"_"$(ls /usr/share/co nsolefonts/ | grep -c -E 'ter-v(22|24|28|32)b'); echo __E""ND1796469450979__$? SF_YES FN_4 
- PASS **Text HUD fallback renders** — r/local/lib/butt
er/tui.js | head -3 | wc -l; echo __E""ND1796469452019__$?
3
- PASS **Wi-Fi tool scripts are valid** — OK; sh -n /usr/lib/butter/load
-wifi && echo LW"_"OK; echo __E""ND1796469453155__$?
SYN_OK
LW_OK
- PASS **butter-wifid brings the cable up by itself (address and default route, no NetworkManager)** —  route | grep -q default && break; sleep 2; done;
 pgrep -f butter-wifid >/dev/null && echo WIFID"_"UP; ip route | head -2; echo _
_E""ND1796469454208__$?
WIFID_UP
default via 10.0.2.2 dev eth0  metric 202 
10.0.2.0/24 dev eth0 scope link  src 10.0.2.15
- PASS **Wi-Fi tools are in the image (iw, wpa_supplicant, dialog, butter-wifi, hot-plug daemon) and Realtek firmware** — dhcpc; do command -v $x >/dev/null && echo OK"_"$x || echo MISSING"_"$x; done;  echo FW"_"$(ls /lib/firmware/rtlwifi/ 2>/dev/null | grep -c 8188eufw); echo __E ""ND1796469455253__$? OK_iw OK_wpa_supplicant OK_butter-wifi OK_butter-wifid OK_butter-net OK_rfkill OK_dialog OK_udhcpc FW_1 
- PASS **All Wi-Fi firmware is visible (Intel, Qualcomm, MediaTek, Realtek, Broadcom, regulatory database)** — rmware/ath11k /lib/firmware/mediatek /lib/firmware/rtw88 /l ib/firmware/rtw89 /lib/firmware/brcm /lib/firmware/rtlwifi/rtl8188eufw* /lib/fir mware/regulatory.db*; do [ -e "$f" ] || echo MISS"_"$f; done; echo N"_"$(find -L  /lib/firmware -type f | wc -l); echo __E""ND1796469456305__$? N_3659 
- PASS **Wi-Fi drivers for the common chip families are present, and usb_modeswitch** — ath10k_pci ath11k_pci ath12k mt7921e mt7921u m t7601u rtw88_8821au rtw88_8812au rtw88_8822bu rtw89_8852be rtw89_8852bu rtl8xxxu  brcmfmac brcmsmac b43 mwifiex_pcie; do modinfo $m >/dev/null 2>&1 || echo NOMOD "_"$m; done; command -v usb_modeswitch >/dev/null && echo MS"_"OK; ls /usr/lib/b utter/extra; echo __E""ND1796469457464__$? MS_OK [0;0maic8800_fdrv.ko[m  [0;0maic_load_fw.ko[m 
- PASS **Extra AIC8800 driver loads into this kernel** — ts 6.18.66-0-lts AIC_LOADS [   33.169732] ** the kernel, report this immediately to your vendor!  ** [   33.169733] **                                                      ** [   33.169735] **   NOTICE NOTICE NOTICE NOTICE NOTICE NOTICE NOTICE   ** [   33.169736] ********************************************************** [   33.174715] usbcore: registered new interface driver aic8800_fdrv 
- PASS **Hot-plug works: a Wi-Fi adapter that appears after boot is noticed by the daemon** — ep -q 'wifi adapt er ready' /var/log/butter-wifid.log 2>/dev/null && break; sleep 1; done; grep 'a dapter ready' /var/log/butter-wifid.log | tail -2; iw dev 2>&1 | head -3; echo _ _E""ND1796469459943__$? WIFID_RUNNING 11:17:41 wifi adapter ready: wlan0 phy#0 	Interface wlan0 		ifindex 4 
- PASS **butter-net sees the Wi-Fi adapter and reports status as JSON** — butter-net status; butter-net scan | head -c 200; echo __E""ND1796469464058_
_$?
{"ok":true,"ip":"10.0.2.15","wired":true,"wifi_adapter":true,"wifi_iface":"wlan0","ssid":"","saved":false}
{"ok":true,"networks":[]}
- PASS **butter-net doctor prints a hardware report** — butter-net doctor | grep -c '^=='; echo __E""ND1796469484979__$?
8
- PASS **Plain tty1 status screen shows name, network, status and address** — twork[0m   Cable
  [2;37mStatus[0m    [1;32mConnected[0m
  [2;37mOpen[0m      [1;37mhttp://10.0.2.15[0m
  [2;37mOpen that address on your phone or laptop to set up and manage servers.[0m
- PASS **Create Java server via web API** — {'ok': True, 'port': 25565, 'join': {'ok': True, 'join': 'bore.pub:7835'}}
- PASS **Java (Paper) server finished starting (log says Done)** — tomicHelper (file:/data/plugins/floodgate-spigot.jar)
WARNING: Please consider reporting this to the maintainers of class org.geysermc.floodgate.shadow.com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper
WARNING: sun.misc.Unsafe::objectFieldOffset will be removed in a future release

- PASS **Phones: Geyser's NetherNet signaling answers on TCP port 19132** — 97__$?
Connecting to 127.0.0.1:19132 (127.0.0.1:19132)
  HTTP/1.1 404 Not Found
wget: server returned error: HTTP/1.1 404 Not Found
---
[11:19:11 INFO]: [Geyser-Spigot] Built-in signaling started on http://0.0.0.0:19132
[11:19:11 INFO]: [Geyser-Spigot] Done (4.282s)! Run /geyser help for help!
- PASS **Java server answers a real Minecraft status ping** — {"description": "A Minecraft Server", "players": {"max": 20, "online": 0}, "version": {"name": "Paper 26.3", "protocol": 777}, "enforcesSecureChat": true}
- PASS **Local tab: player list works (nobody online)** — {'ok': True, 'players': []}
- PASS **Local tab: kick command reaches the server** — {'ok': True}
- PASS **Plugin install refuses links outside the allowed sites** — {'ok': False, 'error': 'Use a direct .jar link from Modrinth, Hangar or GitHub'}
- PASS **Plugin list works** — {'ok': True, 'plugins': ['Geyser-Spigot.jar', 'floodgate-spigot.jar']}
- PASS **Create with 'free internet link' produced a join address** — bore.pub:7835
- FAIL **Friend on the internet can reach the server through the join link** — [Errno 101] Network is unreachable
- PASS **Console: a command typed on the web page runs on the server** — wget -q -O- 'http://127.0.0.1/cgi-bin/api?a=cmd&n=test-java&c=list'; echo __
E""ND1796469580280__$?
{"ok":true,"out":"There are 0 of a max of 20 players online: \n"}
- PASS **Upload: a .jar sent from the web page lands in the server's plugins folder** — tp://127.0.0.1/cgi-bin/api?a=upload&n=test-java&f=t-up.jar'; echo; ls -l /ram
/butter/worlds/test-java/plugins/ | grep -c t-up.jar; echo __E""ND1796469581432_
_$?
{"ok":true,"file":"t-up.jar"}
1
- PASS **Upload: refuses non-.jar files** — i?a=upload&n=test-java&f=x.txt' --po
st-data=hi; echo __E""ND1796469583088__$?
{"ok":false,"error":"Only .jar files"}
- PASS **Cracked mode: turning it on sets online-mode=false** — -E '^(online-mode|enforce-secure-profile)' /ram/butter/worlds/test-java/ser
ver.properties; echo __E""ND1796469604212__$?
{"ok":true,"cracked":true}
enforce-secure-profile=false
online-mode=false
- PASS **Cracked mode: status reports it** — True
- PASS **Cracked mode: turning it off restores online-mode=true** —  echo; 
grep -E '^online-mode' /ram/butter/worlds/test-java/server.properties; echo __E"
"ND1796469646886__$?
{"ok":true,"cracked":false}
online-mode=true
- PASS **Delete the Java server (frees RAM)** 
- PASS **Create Vanilla 1.16.5 server (old Java version)** — {'ok': True, 'port': 25565, 'join': {'ok': True, 'join': 'bore.pub:7835'}}
- PASS **Vanilla 1.16.5 finished starting** — :18] [Server thread/INFO]: Thread RCON Listener started
[11:22:18] [Server thread/INFO]: RCON running on 0.0.0.0:25575
[11:22:19] [RCON Listener #1/INFO]: Thread RCON Client /0:0:0:0:0:0:0:1 started
[11:22:19] [RCON Client /0:0:0:0:0:0:0:1 #2/INFO]: Thread RCON Client /0:0:0:0:0:0:0:1 shutting down

- PASS **Vanilla 1.16.5 answers a real status ping and reports 1.16.5** — {"description": {"text": "A Minecraft Server"}, "players": {"max": 20, "online": 0}, "version": {"name": "1.16.5", "protocol": 754}}
- PASS **Status shows the chosen flavor and version** — {"name": "old-java", "container": "bw-old-java", "state": "running", "type": "java", "flavor": "vanilla", "version": "1.16.5", "port": 25565, "bedrock_port": null, "join": "bore.pub:7835", "cracked": false, "players": 0, "ram": 1308, "cpu": 187.35, "motd": "A Minecraft Server", "max_players": 20, "auto_restart": true, "mem_limit": 1024, "commercial": false, "owner": ""}
- PASS **Create Bedrock server test-bed via web API** — {'ok': True, 'port': 19132, 'join': None}
- PASS **Bedrock test-bed finished starting (log says Server started)** — /12/05 11:22:39 Setting allow-list to false in server.properties
2026/12/05 11:22:39 Setting server-portv6 to 29132 in server.properties
2026/12/05 11:22:39 Setting server-ip to  in server.properties

- PASS **Create Bedrock server test-bed2 via web API** — {'ok': True, 'port': 19133, 'join': None}
- PASS **Bedrock test-bed2 finished starting (log says Server started)** — 12/05 11:22:49 Setting server-port to 19133 in server.properties
2026/12/05 11:22:49 Setting server-portv6 to 29133 in server.properties
2026/12/05 11:22:49 Setting server-ip to  in server.properties

- PASS **Bedrock allow-list is off (friends can join)** —  /ram/butter/worlds/test-bed/server.prope
rties; echo __E""ND1796469776750__$?
server-name=test-bed
allow-list=false
- PASS **Bedrock registered with Mojang's NetherNet signaling (what 26.60+ phones use; RakNet is retired)** — ['[2026-12-05 11:22:39:102 INFO] Contents of server.properties: {"allow-cheats":"false","allow-inbound-script-debugging":"false","allow-list":"false","allow-outbound-script-debugging":"false","block-network-ids-are-hashes":"true","chat-restriction":"None","client-side-chunk-generation-enabled":"true","compression-algorithm":"zlib","compression-threshold":"1","content-log-console-output-enabled":"f
- PASS **Refuses a 3rd server in live mode** — Not enough free memory: this server needs about 700 MB (estimate) and 300 MB must stay free
- PASS **Rejects an invalid name** — Slow down a moment
- PASS **Stop works** 
- PASS **Stopped server shows as not running** — exited
- PASS **Start works** 
- PASS **Delete works** 
- PASS **Web page screenshots taken** 
- PASS **cloudflared is in the image** — cloudflared --version 2>&1 | head -1; echo __E""ND1796469799236__$?
cloudflared
- PASS **Tunnel comes up and its address is stored (address not printed)** 
- PASS **API in device role is on standby (does not take over while primary is fine)** — wget -qO- http://127.0.0.1:8080/health; echo __E""ND1796469809348__$?
{"ok":true,"standby":true,"failover":"standby"}
- FAIL **Device registered itself in the private registry (with a tunnel address, not shown)** — fields: ['active', 'geo', 'id', 'servers', 'ts', 'url', 'wallet']
- PASS **Installer present and target disk visible** — which butter-install && ls /dev/vda; echo __E""ND1796469914172__$? /usr/local/bin/butter-install [1;35m/dev/vda[m 
- PASS **Installer downloads, verifies checksum and writes the disk** — 3M      0   00:03   00:03         205.4M100 649.3M 100 649.3M   0      0 205.3M      0   00:03   00:03         205.4M
Checksum OK. Writing to /dev/vda ...
680853504 bytes (649.3MB) copied, 1.645204 seconds, 394.7MB/s
Verified. ButterOS is installed on /dev/vda. Remove the USB stick and reboot.

- PASS **Installer refuses the disk the system booted from** — ButterOS.iso butter-install --disk /d
ev/sr0 --yes 2>&1 | tail -2; echo __E""ND1796469935736__$?
/dev/sr0 is in use

- PASS **Boots from the internal disk after install (no USB/CD)** 
- PASS **Installed system is ButterOS** — butter-box app.css core.js cursors.css 
- PASS **DualBoot A: test disk with GRUB on ext4 created** — 785d067f-80bb-4757-b7a8-eaa0cf7de7d9
Installing for i386-pc platform.
Installation finished. No error reported.

- PASS **DualBoot A: Linux installer copies ISO + boot files and writes the GRUB entry** — butter-dualboot-linux.sh --remove
/dev/loop0p1    2.9G  844M  1.9G  31% /mnt/a
menuentry "ButterOS (Minecraft hosting)" --class os {
	insmod part_gpt
	insmod part_msdos
	insmod ext2
	insmod xfs
	search --no-floppy --fs-uuid --set=butterboot 785d067f-80bb-4757-b7a8-eaa0cf7de7d9
	linux ($butterboot)/boot/butteros/vmlinuz-lts butter_iso=UUID=785d067f-80bb-4757-b7a8-eaa0cf7de7d9:/butteros/ButterOS.iso
- PASS **DualBoot A: ButterOS boots from the ISO file on the ext4 disk (BIOS)** — 
~ # [6n
~ # stty -echo cols 500 2>/dev/null
~ # ~ # SHELL_READY
~ # 
- PASS **DualBoot A: the ISO is loop-mounted and the web agent answers** — butter_iso=UUID=785d067f-80bb-4757-b7a8-eaa0cf7de7d9:/butteros/ButterOS.iso 2 butter-box {"ok":true}
- PASS **DualBoot B: test disk with an EFI partition and an NTFS partition created** — he number of heads was not specified for /dev/loop0p2 and it could not be obtained automatically.  It has been set to 0.
To boot from a device, Windows needs the 'partition start sector', the 'sectors per track' and the 'number of heads' to be set.
Windows will not be able to boot from this device.

- PASS **DualBoot B: boot files placed on the EFI partition and the ISO on the NTFS drive** — root 688128 Dec  5 11:27 BOOTX64.EFI

/mnt/e/EFI/ButterOS:
total 193619
drwxr-xr-x 2 root root       512 Dec  5 11:27 .
drwxr-xr-x 4 root root       512 Dec  5 11:27 ..
-rwxr-xr-x 1 root root       283 Dec  5 11:27 grub.cfg
-rwxr-xr-x 1 root root    688128 Dec  5 11:27 grubx64.efi
-rwxr-xr-x 1 root root 182949559 Dec  5 11:27 initramfs-lts
-rwxr-xr-x 1 root root  14628352 Dec  5 11:27 vmlinuz-lts

- PASS **DualBoot B: ButterOS boots (UEFI) from the ISO file on the NTFS drive** — [2J[001;001H[=3h[2J[001;001H[2J[001;001H[8;056;240t[2J[001;001H[2J[001;001H[=3h[2J[001;001H[2J[001;001H[8;042;160t[2J[001;001HBdsDxe: loading Boot0002 "UEFI Misc Device" from PciRoot(0x0)/Pci(0x4,0x0)
BdsDxe: starting Boot0002 "UEFI Misc Device" from PciRootty -echo cols 500 2>/dev/null

echo SHELL_READY

~ # [6n
~ # echo SHELL_READY
SHELL_READY
~ # [6n
- PASS **DualBoot B: NTFS read, ISO loop-mounted, web agent answers** — /ButterOS/ButterOS.iso /dev/vda2 on /media/hostdisk type ntfs (ro,relatime,uid=0,gid=0,iocharset=utf8) /media/hostdisk/ButterOS/ButterOS.iso on /media/butteriso type iso9660 (ro,relatime,nojoli /media/butteriso/boot/modloop-lts on /.modloop type squashfs (ro,relatime,errors=continue) {"ok":true}
- PASS **ISO is a hybrid image (MBR boot signature 55aa, so it works written raw to a USB stick)** — out/ButterOS.iso: ISO 9660 CD-ROM filesystem data (DOS/MBR boot sector) 'alpine-butteros butteros x86_64' (bootable) 55aa
- PASS **USB stick boot (BIOS): ButterOS starts from the raw ISO on a USB disk** — tmpfs on / type tmpfs (rw,relatime,mode=755,inode64) BOOT_IMAGE=/boot/vmlinuz-lts modules=loop,squashfs,sd-mod,usb-storage  usbcore.autosuspend=-1 butter=live initrd=/boot/i /dev/sda /dev/sda1 
- PASS **USB stick boot (UEFI): ButterOS starts from the raw ISO on a USB disk** — mount | grep -E '^(tmpfs|rootfs|none) on / ' | head -1; cat /proc/cmdline |  cut -c1-120; ls /dev/sd* 2>/dev/null | head -2; echo __E""ND1796470152967__$? tmpfs on / type tmpfs (rw,relatime,mode=755,inode64) BOOT_IMAGE=/boot/vmlinuz-lts modules=loop,squashfs,sd-mod,usb-storage usbcore.autosuspend=-1 butter=live /dev/sda /dev/sda1 

Idle:
```
cat /etc/hostname; uname -r; free -m | sed -n 2p; echo __E""ND1796469445363_
_$?
butter-box
6.18.66-0-lts
Mem:           3920         156        2918         360         846        3197

```
Status after Java:
```
{"mem": {"total": 3920, "avail": 404, "os": 1741, "servers": 1775, "worlds": 0}, "web_rss_mb": 72.8, "capacity": {"java_need": 1536, "bedrock_need": 700, "keep_free": 300, "java_fits": false, "bedrock_fits": false, "estimate": true}}
```
Status after 2 Bedrock:
```
{"mem": {"total": 3920, "avail": 898, "os": 1970, "servers": 1052, "worlds": 0}, "web_rss_mb": 75.6, "capacity": {"java_need": 1536, "bedrock_need": 700, "keep_free": 300, "java_fits": false, "bedrock_fits": false, "estimate": true}, "servers": [{"name": "test-bed2", "container": "bw-test-bed2", "state": "running", "type": "bedrock", "flavor": "bedrock", "version": "LATEST", "port": 19133, "bedrock_port": 19133, "join": null, "cracked": false, "players": null, "ram": 525, "cpu": 0.61, "motd": "", "max_players": 10, "auto_restart": true, "mem_limit": 1536, "commercial": false, "owner": ""}, {"name": "test-bed", "container": "bw-test-bed", "state": "running", "type": "bedrock", "flavor": "bedrock", "version": "LATEST", "port": 19132, "bedrock_port": 19132, "join": null, "cracked": false, "players": null, "ram": 527, "cpu": 0.67, "motd": "", "max_players": 10, "auto_restart": true, "mem_limit": 1536, "commercial": false, "owner": ""}]}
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
	search --no-floppy --fs-uuid --set=butterboot 785d067f-80bb-4757-b7a8-eaa0cf7de7d9
	linux ($butterboot)/boot/butteros/vmlinuz-lts butter_iso=UUID=785d067f-80bb-4757-b7a8-eaa0cf7de7d9:/butteros/ButterOS.iso modules=loop,squashfs,sd-mod,usb-storage quiet
	initrd ($butterboot)/boot/butteros/initramfs-lts
}

```
NTFS id as read by blkid: 0BE02105538B88BB