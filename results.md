# ButterOS end-to-end test

KVM acceleration: True

- FAIL **Joins a real WPA2 network over simulated radios and gets an address** — {"ok":false,"error":"Could not connect. Check the password and try again."} Not connected. 
- PASS **Joins a real WPA3 network over simulated radios and gets an address** — wlan1: AP-ENABLED  {"ok":true} Connected to 02:00:00:00:01:00 (on wlan0) 	SSID: ButterTest 	freq: 2437.0     inet 10.77.0.12/24 scope global wlan0 

## WPA2
```
{"ok":false,"error":"Could not connect. Check the password and try again."}
Not connected.
DEBUG
nl80211: key_mgmt=0x1ff0f enc=0xfef auth=0x7 flags=0xe5000d30fb5bfbe0 flags2=0x8103 rrm_flags=0x10 probe_resp_offloads=0x0 max_stations=0 max_remain_on_chan=5000 max_scan_ssids=4
EAPOL: SUPP_PAE entering state DISCONNECTED
EAPOL: Supplicant port status: Unauthorized
nl80211: Skip set_supp_port(unauthorized) while not associated
EAPOL: KEY_RX entering state NO_KEY_RECEIVE
EAPOL: SUPP_BE entering state INITIALIZE
nl80211: key_mgmt=0x1ff0f enc=0xfef auth=0x7 flags=0xe5000d30fb5bfbe0 flags2=0x8103 rrm_flags=0x10 probe_resp_offloads=0x0 max_stations=0 max_remain_on_chan=5000 max_scan_ssids=4
nl80211: Failed to set interface 0 to mode 10: -22 (Invalid argument)
EAPOL: SUPP_PAE entering state DISCONNECTED
EAPOL: Supplicant port status: Unauthorized
nl80211: Skip set_supp_port(unauthorized) while not associated
EAPOL: KEY_RX entering state NO_KEY_RECEIVE
EAPOL: SUPP_BE entering state INITIALIZE
WPS:  * Association State
nl80211: Scan trigger failed: ret=-16 (Resource busy)
wlan0: CTRL-EVENT-SCAN-FAILED ret=-16 retry=1
EAPOL: disable timer tick
EAPOL: disable timer tick
WPS:  * Association State
nl80211: Scan trigger failed: ret=-16 (Resource busy)
wlan0: CTRL-EVENT-SCAN-FAILED ret=-16 retry=1
WPS:  * Association State
nl80211: Scan trigger failed: ret=-16 (Resource busy)
wlan0: CTRL-EVENT-SCAN-FAILED ret=-16 retry=1
wlan0: Do not use results from externally requested scan operation for network selection
p2p-dev-wlan0: Do not use results from externally requested scan operation for network selection
WPS:  * Association State
wlan0: Selecting BSS from priority group 0
wlan0:    selected based on RSN IE
wlan0:    selected BSS 02:00:00:00:01:00 ssid='ButterTest'
wlan0: Considering connect request: reassociate: 0  selected: 02:00:00:00:01:00  bssid: 00:00:00:00:00:00  pending: 00:00:00:00:00:00  wpa_state: SCANNING  ssid=0x7f9dc047d270  current_ssid=0
wlan0: Request association with 02:00:00:00:01:00
wlan0: Automatic auth_alg selection: 0x1
wlan0: WPA: Selected cipher suites: group 16 pairwise 16 key_mgmt 2 proto 2
wlan0: WPA: Selected mgmt group cipher 32
wlan0: WPA: AP key_mgmt 0x2 network profile key_mgmt 0x502; available key_mgmt 0x2
wlan0: WPA: using KEY_MGMT WPA-PSK
EAPOL: External notification - EAP success=0
EAPOL: External notification - EAP fail=0
EAPOL: External notification - portControl=Auto
wlan0: SME: Trying to authenticate with 02:00:00:00:01:00 (SSID='ButterTest' freq=2437 MHz)
EAPOL: External notification - portValid=0
wlan0: State: SCANNING -> AUTHENTICATING
nl80211: Authenticate (ifindex=4)
  * Auth Type 0
nl80211: Authentication request send successfully
nl80211: Drv Event 37 (NL80211_CMD_AUTHENTICATE) received for wlan0
nl80211: Authenticate event
wlan0: Event AUTH (10) received
wlan0: SME: Authentication response: peer=02:00:00:00:01:00 auth_type=0 auth_transaction=2 status_code=0
wlan0: Trying to associate with 02:00:00:00:01:00 (SSID='ButterTest' freq=2437 MHz)
wlan0: State: AUTHENTICATING -> ASSOCIATING
nl80211: Associate (ifindex=4)
nl80211: Association request send successfully
nl80211: Drv Event 38 (NL80211_CMD_ASSOCIATE) received for wlan0
nl80211: Associate event
nl80211: Associated on 2437 MHz
nl80211: Associated with 02:00:00:00:01:00
wlan0: Event ASSOC (0) received
wlan0: Association info event
Successfully initialized wpa_supplicant
rfkill: Cannot get wiphy information
rfkill: Cannot get wiphy information
wlan1: interface state UNINITIALIZED->ENABLED
wlan1: AP-ENABLED 
wlan1: CTRL-EVENT-CONNECTED - Connection to 02:00:00:00:01:00 completed [id=0 id_str=]
wlan1: AP-STA-CONNECTED 02:00:00:00:00:00
wlan1: EAPOL-4WAY-HS-COMPLETED 02:00:00:00:00:00
wlan1: AP-STA-DISCONNECTED 02:00:00:00:00:00

```
## WPA3
```
wlan1: AP-ENABLED 
{"ok":true}
Connected to 02:00:00:00:01:00 (on wlan0)
	SSID: ButterTest
	freq: 2437.0
    inet 10.77.0.12/24 scope global wlan0

```