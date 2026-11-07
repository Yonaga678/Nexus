# Nexus 2.59.0: production performance and security review

Date: 4 November 2026. Scope: the supplied private Nexus 2.58.2 installation, application source, startup/deployment scripts, HTTP and realtime authorization, accounts/recovery, message reads, upload storage, dependency pins, frontend asset/media behavior and original-data compatibility. This is a local engineering review and regression exercise, not an independent penetration-test certification or a guarantee against every attack.

## Delivered changes

- Add eight idempotent SQLite indexes for message cursors, thread reply counts, pins, session expiry, active/expired uploads, orphan age and historical welcome artwork. Keep schema 18, tables and record formats. The existing thread-history index already supports reverse scans and is retained without a duplicate index.
- Hydrate each message page with batched reaction/reply/reference reads instead of per-message queries. Batch roster badges and assigned roles, reuse hot prepared statements and inspect only a user's active sockets for activity. Authorization and response fields are preserved.
- Use versioned scrypt hashes with N=32768, r=8, p=3 and 16 random salt bytes for new hashes. Legacy N=16384, r=8, p=1 hashes remain valid. A successful login upgrades a legacy hash with a compare-and-swap update; wrong passwords and stale reset races cannot upgrade or create a session. Existing passwords are unchanged. At most two expensive password jobs run and 32 wait by default; waiting expires after 10 seconds and saturation returns 503 with Retry-After. The memory cost is approximately 32 MiB per current scrypt derivation, separate from process/request overhead.
- Bound accepted upload work globally and per account before multipart parsing or raw chunk buffering. Lock a resumable upload before receiving its chunk; release capacity after success, rejection, parser failure or abort. Retain acknowledged offsets and byte-exact originals. Recheck delegated channel/role artwork permissions using the correct action. Preserve the 5 GiB per-file capability and existing retry flow.
- Check filesystem free space before chunk bodies and multipart streams are accepted. Reserve pending disk work against concurrent checks, with a 128 MiB minimum free-space margin by default. A full disk returns 507 without accepting that chunk. Multipart requests with a known length reserve that length; unknown-length multipart requests reserve one file limit. This is a guard, not a persistent storage quota: other programs and unknown-length multipart bodies can still consume disk during a transfer. Use the resumable client, storage monitoring and appropriate account admission/hosting limits.
- Bound periodic cleanup batches to 128 expired sessions and 128 orphan records, avoid overlapping runs and stop cleanup before closing its database. Retain artwork still referenced by profiles, servers, covers, roles or welcome events. No FFmpeg, transcoding, original-file rewriting or historical video job processing is added.
- Authenticate and rate-limit Engine.IO handshakes before transport allocation, set a 15-second namespace connection deadline, revoke invalid rotated/pruned sessions immediately and reject array-shaped realtime payloads. Existing namespace source-proof and event-level session/permission checks remain active.
- Restrict forwarded host/scheme trust to the actual connected proxy peer. Support explicit proxy IP/CIDR ranges and named loopback ranges; retain legacy one-hop `true` behavior. Origin and rate checks precede JSON parsing/decompression. Bound the number of live rate-limit keys to prevent rotating identifiers from growing the map without limit; existing keys remain enforced while new keys receive backpressure at capacity. Avoid stack-log amplification for expected capacity/storage responses.
- Filter reactions against blocks in both directions for live and HTTP hydration. Previously an incoming block could leak reaction presence through a viewerless broadcast; block/unblock invalidates both caches. Reverse block identities are never returned to the client.
- Apply HTTP header/request/keepalive/connection limits and drain HTTP/realtime work before normal database shutdown. Add `npm run preflight` for redacted, read-only deployment checks. Keep dependency pins and use two test-file processes to avoid parallel password-test memory spikes.

## Private configuration and records

The delivered archive retains every original file under `data/`, including existing uploads and backups, byte for byte. It contains no installed dependencies or Git history. Eight indexes are installed automatically at the next startup; the archive does not pre-open or rewrite the delivered database. Existing passwords upgrade only when their owners successfully sign in.

Only two values in the original `.env` change: `TRUST_PROXY=loopback` and `SECURE_COOKIES=true`. The supplied origin is already HTTPS and the backend is bound to loopback, so these align cookie delivery and forwarded-header trust with the configured deployment. All other values, including secrets, persistent paths and inactive legacy settings, are retained. No private hostname, key, password, message, token or subscription is reproduced in this report. `.env.example` is restored from the prior release's safe template and documents resource tuning without real credentials.

This is a private installation backup/update package. Do not publish this ZIP or its `.env` and `data/` as a public repository or download.

## Measured performance

Same local runtime (Node 24.22.1), sequential before/after runs, disposable fixtures, one Node process, 100,000 messages across 10 channels and 500 members with assigned roles. HTTP measurements include local request/response parsing, use warm caches and 20 serial samples per endpoint. Statement counts instrument every prepared statement, including cached statements. The concurrent history sample uses 120 requests at concurrency 12. No real accounts or external services participate.

| Local measurement | Supplied 2.58.2 | Updated 2.59.0 |
| --- | ---: | ---: |
| History mean | 312.27 ms | 1.91 ms |
| History p95 | 408.99 ms | 3.14 ms |
| SQL statements per history request | 104 | 6 |
| Bootstrap mean | 109.90 ms | 56.65 ms |
| SQL statements per bootstrap | 2054 | 58 |
| History requests/second at concurrency 12 | 3.4 | 686.7 |
| Concurrent history p95 | 7482.07 ms | 40.06 ms |
| Event-loop delay p95 during that sample | 1852.83 ms | 16.40 ms |
| RSS after that sample | 173.0 MiB | 108.0 MiB |

A separate 80-iteration, 100,000-row SQLite microbenchmark reduced mean cursor lookup from 5.092 to 0.098 ms, reply count from 2.941 to 0.068 ms and pin summary from 1.206 to 0.002 ms. Query plans move from a history sort or full thread-index scan to specific indexed lookups. Additional indexes have storage and insert-maintenance cost; these are not zero-cost changes.

These small local samples demonstrate the removed database bottlenecks. They do not predict Internet latency, sustained VPS throughput, arbitrary search cost, a maximum supported community size or protection from a distributed attack. The roster is still included in bootstrap, full-text search remains bounded SQL substring search, and presence/voice state remains in one process. Huge communities require further pagination/search/storage design based on measured use. RSS is an observed snapshot after the sample, not a configured memory ceiling or a hardware sizing promise.

## Tuning

Values are centralized in `server/config.js` and documented in `.env.example`. Existing private settings use these defaults without adding keys.

| Environment key | Default | Purpose |
| --- | ---: | --- |
| PASSWORD_CONCURRENCY | 2 | Active expensive password operations |
| PASSWORD_QUEUE_LIMIT | 32 | Waiting password operations |
| PASSWORD_QUEUE_TIMEOUT_MS | 10000 | Maximum queue wait |
| MAX_SESSIONS_PER_USER | 32 | Retained sessions after new sign-in |
| UPLOAD_CONCURRENCY | 16 | Accepted upload/chunk/finalization work across accounts |
| UPLOAD_ACCOUNT_CONCURRENCY | 4 | Accepted upload work for one account |
| UPLOAD_MIN_FREE_MB | 128 | Free disk space retained before accepting body data |
| HTTP_MAX_CONNECTIONS | 2048 | Direct Node TCP connections |
| RATE_LIMIT_MAX_KEYS | 20000 | Maximum live process-local rate-limit keys |

At default upload concurrency, up to 16 raw 4 MiB chunk payloads may be in progress; parser copies, multipart streams, authentication, SQLite, assets, sockets and the runtime use additional memory. On small hosts lower concurrency/connection budgets after measuring. For one CPU core, PASSWORD_CONCURRENCY=1 can reduce contention. Raising scrypt cost is deliberately a security tradeoff, not a claim of faster password verification. No file-size limit is silently lowered.

## Before global publication

1. Stop the existing service and take a complete offline backup of `.env`, `data/` and any external database/upload paths together. Copying only a live SQLite file can miss its WAL. Test restoration on an isolated copy.
2. Apply all application/release files from this package to the intended installation. Use its included original private files only for this same installation; do not overwrite newer live records with an older backup. Install pinned production dependencies using `npm ci --omit=dev`.
3. Configure the real HTTPS origin and a valid certificate, retain a private Node port and trust only the real proxy peer. This package uses `loopback`; a separate proxy requires its own explicit IP/CIDR range. Make `.env` readable only by the service account and give that account only the storage write access it needs. The supplied systemd/Caddy examples document this arrangement.
4. Run `npm run preflight`. Failures exit nonzero; warnings describe outstanding operator work without exposing secrets or records. First startup builds additive indexes, which can take time and extra disk on a large database; run it during a maintenance window. Restart the actual old Node process and reload clients after deployment.
5. Configure a real TURN relay and test two devices on different networks, including a restrictive/mobile network, with microphone, camera and screen share. No TURN credentials were present in the supplied configuration. STUN alone cannot guarantee connectivity across all networks.
6. SMTP is configured in the supplied private environment, but no provider was contacted. Test recovery-email delivery on the real deployment. Recovery codes and the existing host-assisted recovery flow remain available. Verify push delivery and any browser-visible provider-key domain restrictions against the real origin. No outgoing notification, recovery email or provider/relay request was sent during this audit.
7. Load-test the actual VPS with the expected mix of active users, chat, upload sizes, downloads and relayed calls. Monitor disk/inodes, RSS, event-loop delay, CPU, SQLite/WAL size and proxy errors. Apply edge request limits/abuse controls and an admission/storage policy appropriate to the budget. A five-gigabyte original requires real disk space and bandwidth; there is no unlimited-storage promise.
8. Keep one Node process per SQLite installation. The current app uses in-memory presence, rooms and signaling; multi-worker/multi-host scaling needs shared realtime state and a deliberate file/database design. Schedule backups, restore tests, dependency audits and runtime/security updates.

## References

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): supported scrypt work/memory profiles.
- [Node crypto.scrypt](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback): asynchronous derivation parameters and memory limits.
- [Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html): explicit proxy trust and forwarded headers.
- [Socket.IO server options](https://socket.io/docs/v4/server-options/): handshake admission, buffer and connection deadlines.

See [validation](VALIDATION.md) for the regression and original-data compatibility evidence. A clean dependency advisory scan reports known published findings at the time checked, not an absence of every vulnerability.
