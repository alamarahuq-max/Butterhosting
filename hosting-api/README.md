# ButterHosting backend

Real hosting, all inside this repo. The API runs in a **GitHub Codespace** (the cloud server) and starts every server
as a Docker container. People sign in with **Discord**, and each person only sees their own servers.

Templates: **Minecraft Java** (Paper) and **Minecraft Bedrock**. Nothing else.

## Set it up (about 10 minutes)

1. **Create a Discord application** at https://discord.com/developers/applications → *New Application*.
   Under **OAuth2**, copy the **Client ID** and **Client Secret**. Leave the redirect for step 4.
2. **Add secrets in GitHub**: your profile → *Settings → Codespaces → Secrets → New secret*. Give each one access to this repo.

   | Secret | Value |
   |---|---|
   | `DISCORD_CLIENT_ID` | from step 1 |
   | `DISCORD_CLIENT_SECRET` | from step 1 |
   | `FRONTEND_URL` | your Vercel URL, e.g. `https://butterhosting.vercel.app` (no trailing slash) |
   | `SESSION_SECRET` | any long random string (`openssl rand -hex 32`) |
   | `ADMIN_DISCORD_IDS` | optional: your Discord user ID(s), they get no server limit |
   | `PUBLIC_HOST` | optional: host for web template links outside Codespaces |

3. **Open a Codespace** on this repo (*Code → Codespaces → Create codespace on main*, pick at least 2 cores / 8 GB).
   The API starts by itself (`.devcontainer/start.sh`). Its log prints the exact **redirect URL** to use next.
4. **Back in Discord → OAuth2 → Redirects**, add:
   `https://<your-codespace-name>-8080.app.github.dev/auth/discord/callback`
5. **No manual port step.** Codespaces resets port 8080 to private after every restart, so the Codespace re-publishes it itself every minute. For that, add one more Codespaces secret once: `GH_TOKEN` = a [classic personal access token](https://github.com/settings/tokens/new?scopes=codespace) with only the `codespace` scope. (Without it you have to set 8080 to Public by hand each time.) The Codespace's own default token can't change port visibility, which is why this is needed.
6. Put the API address in **`config.js`** at the repo root, commit, and Vercel redeploys:
   ```js
   window.BUTTER_API = "https://<your-codespace-name>-8080.app.github.dev";
   ```
7. Open your Vercel site → **Open dashboard** → *Continue with Discord*.

## API

All routes except `/health` and `/auth/*` need `Authorization: Bearer <token>`.

| Route | What it does |
|---|---|
| `GET /auth/discord` | starts Discord login |
| `GET /me` | the signed-in user |
| `GET /servers` | your servers with live CPU, memory and players |
| `POST /servers` | `{ "name": "my-smp", "tpl": "minecraft" }` creates and starts one |
| `POST /servers/:id/start` `stop` `restart` `delete` | control a server |
| `GET /servers/:id/logs` | last 150 log lines |
| `POST /servers/:id/command` | `{ "cmd": "list" }` Minecraft console (RCON) |
| `POST /servers/:id/link` | Minecraft: create the free join link |

## Good to know

- **Codespaces sleep** when idle, and servers stop with them. Containers use `--restart unless-stopped`, so they come back when the Codespace wakes.
- **Join links (Minecraft).** In the dashboard, click **Make join link** on a running Minecraft server. It sets up
  [Minekube Connect](https://connect.minekube.com), which gives a free address like `bh-myserver-a1b2.play.minekube.net`.
  Nothing to forward or buy, and no domain. The server restarts once (about a minute). Catches, honestly:
  it's a third-party service (if Minekube is down, the link is down); Java Edition only; it turns off
  `enforce-secure-profile` (affects signed chat only); names are first come, first served and are not reserved by an account.
  Linking needs Codespace internet access to modrinth.com and minekube.net (default Codespaces allow it).
- Data lives in `hosting-api/data` (git-ignored). Each server has its own Docker volume.
- Limits: 3 servers per person by default (`MAX_SERVERS_PER_USER`), 1.5 GB for Minecraft, 256 MB for the rest.

## Run it on your own machine

```bash
cd hosting-api
FRONTEND_URL=http://localhost:3000 DISCORD_CLIENT_ID=... DISCORD_CLIENT_SECRET=... node server.js
```
For testing without Discord, add `DEV_LOGIN=1` and open `/auth/dev?id=1`. Never set it in production.

## Settings, mods and Bedrock

- **Settings** (dashboard, Settings button on a Minecraft server): software (Paper, Purpur, Fabric, Forge, Vanilla), version, memory, game mode, difficulty, max players, view distance, seed, MOTD, whitelist, PvP, hardcore, nether, flight, auto-stop when empty. Saving recreates the container with the new settings; the world is kept.
- **Mods and plugins:** upload a `.jar` in the same dialog (max `MAX_UPLOAD_MB`, default 100). Paper and Purpur use `plugins/`, Fabric and Forge use `mods/`. Restart to load. Free join links only work on Paper and Purpur.
- `MAX_RAM_GB` (default 2) caps the memory a user can give one server.
- **Bedrock:** Minekube lists Bedrock support on its Hangar page ("handled by the Connect edge"), so the same join link should work for Bedrock players. This is not tested by us; their docs don't spell out the Bedrock port or address format.

## Bedrock servers (UDP)

Choose **Minecraft Bedrock only** when creating a server. It runs the official Bedrock server on a UDP port. Bedrock players need a UDP tunnel, and the Java link provider (Minekube) is TCP only, so this part is **not one-click**:

1. Make a free account at [playit.gg](https://playit.gg) and create an **agent** there. Copy its secret key.
2. In Codespaces secrets add `PLAYIT_SECRET` with that key and restart the Codespace. The agent then runs next to the servers.
3. On playit.gg click **Create Tunnel → Minecraft Bedrock**, and set the local address to `127.0.0.1:<port>`. The port is the one the dashboard shows for that server (25600 or above).
4. Copy the address playit shows (like `180.ip.ply.gg:17019`) and press **Address** on the server in the dashboard.

You do steps 1, 2 once. Step 3 and 4 are per server. I couldn't check playit's free-tier limits on tunnel count, so check them on their site.

## RAM mode

Set `WORLD_DIR` to a tmpfs folder and worlds are stored there instead of in Docker volumes (see `os/` for the backup service).


## Ads (free, ad-supported)

ButterHosting is meant to be free and paid for by ads. The code is ready: `ads.js` loads Google AdSense only when you fill `BUTTER_ADS` in `config.js` (publisher ID and one slot ID each for `landing` and `dash`). While it is empty, no ad script loads and no ad boxes show. Things to know:

- AdSense must approve your site first. They tend to reject pages that are mostly a login wall, or have very little content, and `*.vercel.app` addresses are often a poor fit; a custom domain helps a lot. I can't promise approval.
- Ads are on the landing page and below the server list. None sit next to buttons, because AdSense bans layouts that cause accidental clicks.
- Visitors in the EU/UK need a cookie-consent banner for personalised ads. That isn't built.
- Ad blockers hide ads. Income from a small site is usually tiny, so don't count on it covering a server bill.
- You could swap in another ad network by editing `ads.js`.

## Failover (backup machine)

If the Codespace is asleep, a ButterOS machine can run the servers instead, and hand everything back afterwards. Nobody sees the machine's address: the browser only talks to your site, and the site's `api/relay.js` function forwards to whichever machine is alive.

One-time setup:
1. In the private repo make a **fine-grained token** with *Contents: read and write* (for the machines) and another with *Contents: read* (for Vercel).
2. Codespaces secrets: `REGISTRY_REPO` (`owner/repo`), `REGISTRY_TOKEN` (the read+write one), and a fixed `SESSION_SECRET` (any long random text). The Codespace then publishes its state and worlds (worlds under 400 MB each, hourly) to the private repo (a `registry` branch and a private release called `butter-worlds`).
3. Vercel project env vars: `REGISTRY_REPO`, `REGISTRY_READ_TOKEN`, `PRIMARY_URL` (the Codespace API URL, the same as `BUTTER_API`).
4. On each ButterOS machine: menu, *Failover: be the backup machine*. Enter the repo, the read+write token and the same `SESSION_SECRET`.

What happens: the machine watches the Codespace's heartbeat. If it is silent for 2.5 minutes the machine downloads the database and worlds and starts the servers. When the Codespace wakes up it asks for the work back, the machine stops the servers cleanly, uploads everything and the Codespace carries on. The same upload happens when the machine is shut down.

Limits, on purpose: only one machine is active at a time; while on a backup machine nobody can start a *new* Discord sign-in (existing logins keep working), and uploads through the site are limited to 4 MB; backup machines need a free tunnel (Cloudflare quick tunnel, no account) so the site can reach them; worlds over 400 MB are not synced; a server you had stopped starts again after a takeover.

## Payouts (proof of concept, no money moves)
Machines that host for the site are credited only for time the network VERIFIED (see "Paid hosting: verified earnings" below). Self-reported numbers earn nothing, and the old `PAYOUT_LEDGER` heartbeat path has been removed.
Known limits: a machine could lie about its servers, so a real version must have the main server join the Minecraft address itself and credit only what it can reach; and hosting by home machines currently happens only during a failover, because servers are not yet spread across machines.

## Storage and the "Docker error"
Codespaces has a small disk (32 GB). If the dashboard says Docker has an error, it is usually one of two things: Docker-in-Docker is still starting (wait a minute; `start.sh` now waits for it and tries to start it), or the disk is full. The API now refuses to create servers when less than `MIN_FREE_GB` (default 3) is free and the dashboard says so. To free space: delete old Codespaces you do not use, run `docker system prune -a` (this removes server images; they are downloaded again when needed), and keep large worlds out of the Codespace (failover copies are capped at 400 MB per server).

## Paid hosting: verified earnings (USDC)
Machines running ButterOS or the Butter app can "Host commercially". They are paid only for **verified** hosting time:

- **Challenge, every minute.** Each heartbeat reply carries a fresh random number. The next heartbeat must answer it with `HMAC(sha256(secret), number)`. A replayed or copied heartbeat fails.
- **Probe, every minute, per customer server.** The network connects to the server's public join address (the free internet link) and does a Minecraft status ping. It only counts if the MOTD carries that server's secret canary (`BH-…`), which the host receives in the work assignment. Probes only go to public addresses on ports 1024 and up.
- Only servers that passed the probe, in a heartbeat whose challenge was answered, are credited (one minute each, at most 5 minutes per heartbeat). Standby machines and silent gaps earn nothing. Counters per day (`ver` in the ledger) feed the "Verifications today" number in the dashboard.
- **Daily pool split.** `node settle.js 2026-12-01 25.00 --max-rate 0.05 --token <USDC contract>` (run on the API machine; it reads `DATA_DIR/nodes`, or set `NODES_DIR`) keeps a 5% platform fee off the top (`--fee`, default 5; hosters split the other 95%) and splits the rest that day's pool by verified server-hours, in whole micro-dollars so the payouts add up exactly, holds balances under the minimum, refuses to settle a day twice, and writes `payout-<day>.csv` in Safe "CSV Airdrop" format.
- **Sending.** The CSV is uploaded in a Safe multisig (or any batch sender) and sent from your wallet. No private key is stored in this repo. Afterwards `node settle.js --paid 2026-12-01 0x<tx hash>` records the transaction. Nothing is sent automatically.

Limits worth knowing: a probe proves that something reachable answers as that server, not that the world data is intact. Hosts without an internet link earn nothing, because nothing can be verified. Bedrock customer servers are not offered yet.

Tests: `node verify.test.js`, `node nodes.test.js`, `node payouts.test.js`.

### Attacks tried against this (node attack.test.js)

`attack.test.js` tries to earn without hosting, against the real code, and must end with "0 of N attacks still work". What it covers and the result:

| Attack | Result |
|---|---|
| One fake responder answers for 6 customers (6x pay) | blocked: each server needs its own address and MOTD may hold only its own canary |
| Server on only at heartbeat moments | blocked: both heartbeat probes must pass, then random surprise probes (every ~8-40 s) set the share; one heartbeat credits at most 90 s |
| Fake machines claiming huge RAM / 50 slots to collect customers | blocked: a machine needs 30 verified heartbeats first, holds at most 6 servers whatever it claims |
| Machine that fails every probe keeps the customer | blocked: 10 failed checks in a row take the server away and add a strike (3 strikes = no new customers) |
| Using probes as a port scanner (error text) | blocked: every failure reads the same to the host |
| Anonymous enroll spam | blocked: 10 per address per hour, 5000 machines in total |
| Heartbeat saved after settle undoes "paid" | blocked: balances live in their own `bal-<id>.json` that only settle writes |
| Fake farm drains the pool | limited: price cap (`--max-rate`, default $0.05 per verified server-hour) |
| **A program that imitates the Minecraft ping** | **not blockable by probing**: from outside it is a server. Its damage is capped by the price cap, and a failing real player experience is the only full proof. |

### Copied from other peer-to-peer networks

- **Held-back earnings (Storj, [storj.dev/node/faq/held-back-amount](https://storj.dev/node/faq/held-back-amount)).** A new machine is paid 25% of what it earns in months 1-3, 50% in months 4-6, 75% in months 7-9 and everything after that; the rest is held. At month 16 half of the held amount is returned, the other half when the machine leaves properly (`node settle.js --exit <id> graceful`). If it just disappears (`--exit <id> abrupt`) what was held is forfeited. Faking costs more than it pays.
- **Reputation score (Storj audit scoring, [audit-suspend blueprint](https://github.com/storj/storj/blob/6c34ff64adde51c5d819b2800ef1e59f67f75f0e/docs/blueprints/audit-suspend.md)).** Every check is an audit: `alpha = L*alpha + w(1+v)/2`, `beta = L*beta + w(1-v)/2`, `score = alpha/(alpha+beta)`. Below 0.6 the machine is suspended (earns nothing, no new customers, checks continue so it can recover above 0.7); suspended for more than 24 h it loses its customers. The numbers (L 0.95, w 1, start alpha 10) are my own: Storj's were not in the pages I read.
- **Looked at, not copied.** Akash pays providers per block out of a customer-funded escrow, which fits once customers pay (here the daily pool is a fixed sum). Flux and Sia lock collateral on-chain; that needs a token contract and is a later step.
