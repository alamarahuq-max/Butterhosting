#!/usr/bin/env python3
"""Real Wi-Fi join test on the built ISO: two simulated radios, one acts as the router in its own network namespace.
usage: wifi-e2e.py ButterOS.iso OUTDIR"""
import os, sys, base64
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "e2e.py")).read()
exec(src[:src.index("class VM:")])          # settings, check(), flush_results()
a = src.index("class VM:"); exec(src[a:src.index("    def kill(self):", a)])
class W(VM):
    def kill(self): self.p.kill()

PW = "p@ss w0rd$x!"
AP = {"WPA2": 'key_mgmt=WPA-PSK\n proto=RSN\n pairwise=CCMP\n psk="%s"' % PW,
      "WPA3": 'key_mgmt=SAE\n proto=RSN\n pairwise=CCMP\n ieee80211w=2\n sae_password="%s"' % PW}
def script(mgmt):
    return """butter-net forget >/dev/null; pkill -f butter-ap.conf; pkill udhcpd; [ -f /tmp/ns.pid ] && kill $(cat /tmp/ns.pid); sleep 1; rmmod mac80211_hwsim 2>/dev/null; sleep 1
unshare -n sleep 600 >/dev/null 2>&1 & NS=$!; echo $NS > /tmp/ns.pid; modprobe mac80211_hwsim radios=2; sleep 4
A=$(ls /sys/class/net | grep ^wlan | sort | tail -1); iw phy $(cat /sys/class/net/$A/phy80211/name) set netns $NS; N="nsenter -t $NS -n"
cat > /tmp/butter-ap.conf <<'C'
network={
 ssid="ButterTest"
 mode=2
 frequency=2437
 %s
}
C
$N wpa_supplicant -D nl80211 -i $A -c /tmp/butter-ap.conf > /tmp/ap.log 2>&1 &
sleep 4; grep -E "AP-ENABLED|fail" /tmp/ap.log | head -5
$N ip link set $A up; $N ip addr add 10.77.0.1/24 dev $A
: > /tmp/leases; printf 'start 10.77.0.10\\nend 10.77.0.20\\ninterface %%s\\nlease_file /tmp/leases\\noption subnet 255.255.255.0\\n' $A > /tmp/udhcpd.conf; $N udhcpd /tmp/udhcpd.conf
R=$(butter-net join ButterTest '%s'); echo "$R"
I=$(ls /sys/class/net | grep ^wl | head -1); iw dev $I link | head -3; ip -4 addr show $I | grep inet
case "$R" in *'"ok":true'*) ;; *) echo DEBUG; pkill -f 'wpa_supplicant.conf'; sleep 1; timeout 25 wpa_supplicant -d -i $I -c /etc/wpa_supplicant/wpa_supplicant.conf 2>&1 | grep -v hexdump | grep -i -E 'select|skip|auth|assoc|reject|fail|key_mgmt|EAPOL|4-Way|CTRL-EVENT' | head -60; tail -15 /tmp/ap.log;; esac
""" % (mgmt, PW)

vm = W("wifi", ["-cdrom", ISO, "-boot", "d"])
try:
    if not vm.boot_to_shell(): check("ISO boots", False, vm.buf[-300:]); raise SystemExit(1)
    time.sleep(15)
    full = []
    for label, mgmt in AP.items():
        b = base64.b64encode(script(mgmt).encode()).decode()
        vm.sh("rm -f /tmp/j.b64", 20)
        for i in range(0, len(b), 400): vm.sh("echo -n %s >> /tmp/j.b64" % b[i:i+400], 20)
        c, o = vm.sh("base64 -d /tmp/j.b64 > /tmp/join.sh; sh /tmp/join.sh 2>&1", 150)
        full.append("## %s\n```\n%s\n```" % (label, o[-6000:]))
        check("Joins a real %s network over simulated radios and gets an address" % label, '"ok":true' in o and "10.77.0." in o, o.split("DEBUG")[0].replace("\n", " ")[-250:])
    _X.extend(full)
finally:
    flush_results(); vm.kill()
sys.exit(0 if RES and all(r[1] for r in RES) else 1)
