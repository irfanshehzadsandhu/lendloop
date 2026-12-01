# n8n workflows for LendLoop

## Start

```bash
# from repo root
cp .env.example .env.local   # fill secrets
docker compose -f n8n/docker-compose.yml --env-file .env.local up -d
```

UI: http://localhost:5678 (`admin` / `N8N_BASIC_AUTH_PASSWORD`)

## Import order

1. `workflows/03-error-workflow.json` — activate; note its name for error routing
2. `workflows/01-request-notification.json` — set Error Workflow → error handler; activate
3. `workflows/02-overdue-reminders.json` — same; activate

Environment variables expected inside n8n (compose injects them):

- `LENDLOOP_WEBHOOK_SECRET` — HMAC verify for inbound webhooks
- `LENDLOOP_SERVICE_SECRET` — Bearer for Convex HTTP routes
- `LENDLOOP_CONVEX_SITE_URL` — e.g. `https://xxx.convex.site`

No secrets are embedded in the exported JSON.

## HMAC note

Convex signs `JSON.stringify(payload)`. The Verify HMAC node re-serializes the parsed body the same way. If verification fails in your n8n version, enable raw body on the Webhook node and hash that string instead.

## Retries

In each workflow’s settings, enable retry on failure (e.g. 3 attempts). Failed executions surface in **Executions** and via the Error Workflow — they should never fail silently.
