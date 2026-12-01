# LendLoop

Neighborhood tool-lending board: neighbors list tools, request to borrow them, and get automated notifications and overdue reminders via n8n.

**Stack:** Next.js (App Router) · Clerk · Convex · n8n · TypeScript

## Features

- Public landing with available tools (name + category only)
- Authenticated browse, list/edit/delete own tools, borrow requests, approve/decline, mark returned
- Roles: `user` and `admin` (RBAC enforced in Convex, not only UI)
- Admin: remove any listing, view all loans, mark Trusted Lender
- n8n workflows: request notifications (HMAC-signed webhooks) + daily overdue reminders with idempotent write-back
- Automation activity shown on each loan

## Local setup

### 1. App dependencies

```bash
npm install
cp .env.example .env.local
```

### 2. Clerk

1. Create an application at [clerk.com](https://clerk.com).
2. Copy publishable + secret keys into `.env.local`.
3. In Clerk → JWT Templates, create a template named **`convex`** (Clerk’s Convex template).
4. Note your Frontend API URL (issuer), e.g. `https://xxx.clerk.accounts.dev`.

### 3. Convex

```bash
npx convex dev
```

This creates a deployment, writes `NEXT_PUBLIC_CONVEX_URL`, and regenerates `convex/_generated`.

In the **Convex dashboard → Settings → Environment Variables**, set:

| Variable | Purpose |
|----------|---------|
| `CLERK_JWT_ISSUER_DOMAIN` | Clerk issuer URL |
| `ADMIN_EMAILS` | Comma-separated emails promoted to `admin` on `ensureUser` |
| `N8N_WEBHOOK_URL` | e.g. `http://host.docker.internal:5678/webhook/lendloop-request` |
| `N8N_WEBHOOK_SECRET` | Shared HMAC secret (same as local `.env`) |
| `N8N_SERVICE_SECRET` | Bearer token for n8n → Convex HTTP routes |

Also set `CONVEX_SITE_URL` in `.env.local` / docker-compose (from Convex dashboard → Settings → URL ending in `.convex.site`).

### 4. Run the Next.js app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. n8n (Docker)

```bash
cd n8n
cp ../.env.example ../.env.local   # if not already
export $(grep -v '^#' ../.env.local | xargs)  # or use a .env next to compose
docker compose up -d
```

Open [http://localhost:5678](http://localhost:5678) (basic auth: `admin` / `N8N_BASIC_AUTH_PASSWORD`).

Import workflows from `n8n/workflows/` (error handler first, then request + overdue). Point workflow settings **Error Workflow** at `LendLoop — Error handler`.

Activate workflows. Copy the production webhook URL into Convex `N8N_WEBHOOK_URL`.

> On macOS/Windows Docker, Convex Cloud reaches n8n via a tunnel (ngrok, Cloudflare Tunnel) or n8n Cloud — `host.docker.internal` only works when Convex can reach your machine. For local demos without a public webhook, omit `N8N_WEBHOOK_URL` and Convex records **mock** automation events instead.

## Architecture

```
Next.js (Clerk session)
    ↓ ConvexProviderWithClerk
Convex (schema, RBAC mutations/queries, HTTP actions)
    ↓ HMAC-signed POST on loan create/status change
n8n Webhook → verify HMAC → mock notify → respond
n8n Cron (daily) → GET /overdue-loans → notify → POST /reminder-ack (idempotent)
```

### Data model

- **users** — clerkId, email, role (`user`|`admin`), trustedLender
- **tools** — owner, name, category, condition, description, status
- **loans** — tool, lender, borrower, date range, status
- **automationEvents** — loan-scoped log with `idempotencyKey`

### Security & data minimization

- Public query returns **name + category only** (no owner PII).
- Webhook payloads include only: event, loanId, toolName, status, recipientEmail, dates.
- HMAC-SHA256 (`X-LendLoop-Signature`) on Convex → n8n; Bearer / HMAC on n8n → Convex.
- Secrets live in env vars and n8n credentials — **not** in exported workflow JSON.
- Reminder acks use `overdue_reminder:{loanId}:{YYYY-MM-DD}` so retries do not duplicate events.
- RBAC: `requireUser` / `requireAdmin` / ownership checks inside Convex mutations.

### Roles

| Action | user | admin |
|--------|------|-------|
| CRUD own listings | ✓ | ✓ |
| Request / act on own loans | ✓ | ✓ |
| Remove any listing | | ✓ |
| View all loans | | ✓ |
| Mark Trusted Lender | | ✓ |

## Production hardening (what I would change)

- Clerk + Convex production deployments; rotate webhook/service secrets regularly.
- Replace mock notify with SES/Postmark or Slack; keep payload minimal.
- Rate-limit HTTP actions; add structured audit logs (who approved what, when).
- CSP and security headers on Next.js; short-lived sessions.
- Private networking or mTLS between Convex and n8n; no public n8n UI.
- Backups / PITR for Convex; retention policy on `automationEvents`.
- For healthcare-adjacent products: encryption at rest, access audit trails, BAAs with vendors, explicit retention/deletion — not claimed here for this demo.

## Tests

```bash
npm run test:once      # CI-friendly single run
npm test               # watch mode
```

Coverage includes HMAC verify/sign, admin allowlist helper, UI labels, and Convex RBAC / loan flows via `convex-test` (no live Clerk/Convex required).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Next.js dev server |
| `npx convex dev` | Convex sync + codegen |
| `npm run build` | Production build |
| `npm run test:once` | Run unit + Convex tests |
| `docker compose -f n8n/docker-compose.yml up -d` | Start n8n |

## License

MIT — assessment take-home; not affiliated with Fluence.
