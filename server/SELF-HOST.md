# MiniReel self-host backend

This dependency-free Node.js service runs the production Vite bundle and the app-owned JSON API on one origin. Use Node.js 24 LTS (SQLite is built in). Sites is for the gated design preview only; this Node runtime is intended for your own machine or server.

1. Install the frontend dependencies and run `pnpm build` from the project root.
2. Set `MINIREEL_ORIGIN` to the exact HTTPS site origin (no trailing slash), optionally set `PORT` (default 8787), and run `node server/start.mjs`. For local development the default origin is `http://127.0.0.1:8787`. By default the process listens on loopback; terminate TLS on a same-host reverse proxy. Forward all MiniReel requests including the video route. Preserve Range and Content-Range headers.
3. Before first start set `MINIREEL_ADMIN_USER` (2–40 characters) and `MINIREEL_ADMIN_PASSWORD` (12–256 characters) through a private environment or secret file. Use a unique strong password. There are no demo accounts. After first start remove the bootstrap password from service configuration: it is ignored if an admin already exists. Admin creates invitations from the private admin UI. Registration always requires a valid unused invitation; the setting cannot be disabled.
4. Use `MINIREEL_DB` for durable SQLite storage (default `data/minireel.sqlite`). This small single-instance service uses a bounded document for accounts and aggregate watch events. Back up the DB with SQLite-aware tooling (or while the process is stopped); protect the database and its WAL files. Persistent tabs on multiple worker replicas are not supported. Clearing browser storage does not delete account data.
5. Optional: `MINIREEL_TRUSTED_PROXY` sets the exact IP of a proxy that overwrites or appends the genuine client IP as the rightmost value of `X-Forwarded-For`. Only use it if the backend listener cannot be reached except through that trusted proxy, and do not use a range. Without it, IP rules use the peer socket address (normally the reverse proxy). Account/admin routes are private; don't expose SQLite or forward generic provider RPC.

Video passes through the Web server and consumes its outbound bandwidth. Live watching statistics reflect authenticated progress reports, not CDN metrics. Play events expire after 31 days and at most 10,000 events persist; current viewers approximate distinct accounts that reported progress during the last 2 minutes. Repeated progress in a 30-minute window counts one play. The denied-request counter is sampled at most once per second per source address to bound writes, and is not a full firewall metric.

Run backend automated checks with `node --test server/*.test.mjs`. They use only locally created accounts/metadata, with no upstream calls.

## Core

Set MINIREEL_CORE_URL to the private Core HTTP origin, for example http://127.0.0.1:8780. Use a separate Core profile. Keep its RPC and administration routes private. MiniReel authenticates each stream request and maps episode numbers through detail to Core MP4 streams. Danmaku is read-only.

MINIREEL_COVER_ORIGINS accepts comma-separated HTTPS origins and defaults to https://p3-novel.byteimg.com when Core is configured. An empty string disables remote covers.
