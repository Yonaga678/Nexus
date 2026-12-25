# Nexus VPS service

Run one Nexus Bun process for one SQLite database. This process owns the API, permissions, Socket.IO signaling, sessions, stored messages and file storage. The website uses the service through HTTPS. Never expose a raw database port to clients.

## Start

Use Bun 1.5.0 or later. Extract the complete project and preserve `.env` and `data/` during upgrades. On Linux run `bash start.sh`; on Windows run `start.bat`. These launchers verify the release, install missing/mismatched dependencies, open the configured persistent database and start the server in the foreground. They do not erase or reset existing records.

Use `.env.example` to prepare your own `.env`. For a normal HTTPS reverse proxy, set `PUBLIC_ORIGIN` to the exact public HTTPS origin, `TRUST_PROXY=loopback`, `SECURE_COOKIES=true`, and keep `HOST=127.0.0.1`. Configure TURN for real-network calls as described in the main README. Keep credentials and creator claim values only on the VPS.

`DATABASE_PATH` defaults to `data/nexus.sqlite`; `UPLOAD_PATH` defaults to `data/uploads`. Both must survive process restarts and upgrades. Back up the database and uploads together. Stop Nexus before a filesystem backup so SQLite has closed its journal/WAL correctly, or use a proper online SQLite backup tool. Do not copy only a live `.sqlite` file and assume pending WAL data was included.

## Keep it running on Linux

For an existing systemd installation, replace the previous executable in the installed unit. Use the actual absolute Bun path available to the service account. The example uses `/usr/local/bin/bun`. Run `systemctl daemon-reload` after editing the unit, restart Nexus and verify `/api/ready` reports 2.65.0. The sample unit starts Bun directly with its standard memory profile.

The supplied `nexus.service` is an **example**, installed manually by the server administrator. Create a dedicated `nexus` service account, place the project at `/opt/nexus`, install production dependencies there with `bun install --frozen-lockfile --production --ignore-scripts`, and give that account access to `data/`. Confirm the Bun executable path before copying the unit to systemd. Adjust `WorkingDirectory`, `ExecStart`, and `ReadWritePaths` together if your paths differ. Then enable/start the unit using your normal server administration workflow. Logs go to journald; the foreground scripts write to the console.

`Caddyfile.example` shows a minimal TLS reverse proxy. Replace its example hostname with your real domain and point its DNS at the VPS. Caddy proxies HTTP and WebSocket traffic to the same Bun port. Keep SQLite and file storage on persistent local disks. Proxy/load-balancer upload size and timeout settings must permit your intended file size.

Do not run multiple independent workers against this app and expect voice presence or signaling to synchronize: those realtime maps currently live in one process. A shared realtime adapter and deliberate storage design are needed before horizontal scaling.

## Readiness

- `/api/health` identifies the running website version and exact UI build.
- `/api/ready` reads actual application tables and returns a UI build identifier and protocol version. A database read failure returns 503 and logs an error without exposing a database path or records. This route has its own request rate limit.
- Neither endpoint performs a full database integrity scan or certifies external media connectivity.

The website uses its reconnect notice during outages. Stop Nexus, copy the complete ZIP application contents over the existing installation while retaining `.env` and persistent storage, then restart its service. No separate update launcher is required.

## Check before opening registration

Run `bun run preflight` after installing dependencies and setting the private environment. It checks the release, HTTPS/cookie/proxy settings, read-only SQLite integrity, storage permissions/free-space reserve and whether relay/email configuration exists. Its output excludes hostnames, secrets, records and filesystem paths. `--json` is available through `bun run preflight -- --json`. A failure exits nonzero; warnings require an operator decision. It never sends mail, push notifications or TURN probes.

Use explicit proxy peer ranges. `loopback` covers a reverse proxy or tunnel agent on the same host; use actual proxy IP/CIDR ranges for a separate proxy. Forwarded headers are ignored when the TCP peer is outside those ranges. The legacy `true` setting retains one-hop behavior for existing deployments but is less explicit. Keep the backend port private.

See [production verification and measured limits](../docs/PRODUCTION_AUDIT.md) for the current performance results, tuning values, backup/update steps and remaining deployment checks. Runtime indexes are additive; password hashes upgrade on successful login. This private archive contains real configuration and data and must not be distributed as a public source release.
