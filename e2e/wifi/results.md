# ButterOS end-to-end test

KVM acceleration: True

- PASS **Joins a real WPA2 network over simulated radios and gets an address** — base64 -d /tmp/j.b64 > /tmp/join.sh; sh /tmp/join.sh 2>&1; echo __E""ND17965 36250846__$? {"ok":true} Connected to 02:00:00:00:01:00 (on wlan0) 	SSID: ButterTest 	freq: 2437.0     inet 10.77.0.12/24 scope global wlan0 
- PASS **Joins a real WPA3 network over simulated radios and gets an address** — base64 -d /tmp/j.b64 > /tmp/join.sh; sh /tmp/join.sh 2>&1; echo __E""ND17965 36295541__$? wlan1: AP-ENABLED  {"ok":true} Connected to 02:00:00:00:01:00 (on wlan0) 	SSID: ButterTest 	freq: 2437.0     inet 10.77.0.12/24 scope global wlan0 

## WPA2
```
base64 -d /tmp/j.b64 > /tmp/join.sh; sh /tmp/join.sh 2>&1; echo __E""ND17965
36250846__$?
{"ok":true}
Connected to 02:00:00:00:01:00 (on wlan0)
	SSID: ButterTest
	freq: 2437.0
    inet 10.77.0.12/24 scope global wlan0

```
## WPA3
```
base64 -d /tmp/j.b64 > /tmp/join.sh; sh /tmp/join.sh 2>&1; echo __E""ND17965
36295541__$?
wlan1: AP-ENABLED 
{"ok":true}
Connected to 02:00:00:00:01:00 (on wlan0)
	SSID: ButterTest
	freq: 2437.0
    inet 10.77.0.12/24 scope global wlan0

```