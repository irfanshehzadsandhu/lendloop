# LendLoop Take-Home Plan

## Context

LendLoop is a neighborhood tool-lending board where neighbors list tools, request to borrow them, and receive automated notifications and reminders via n8n.

**Stack:** Next.js (App Router), Clerk, Convex, n8n, TypeScript.

**Defaults locked in for this plan:**
- **n8n:** self-hosted via `docker-compose` (matches README/docker deliverable; works offline for reviewers).
- **Notifications:** mock notification sink (HTTP logger / Convex `automationEvents` write) so the demo runs without Slack/email credentials; structure workflows so swapping to email/Slack is one credential change.
- **Admin role:** set via Convex `users.role` (seed one admin by Clerk user ID / email allowlist in env); enforce all RBAC in Convex mutations/queries.

## Architecture

```mermaid
flowchart TB
  subgraph client [Next.js App]
    PublicPage[Public landing]
    AuthUI[Clerk auth UI]
    Dash[Authenticated views]
  end

  subgraph convex [Convex]
    Schema[users tools loans automationEvents]
    Mutations[RBAC mutations]
    Queries[Filtered queries]
    Http[HTTP actions for n8n]
    WebhookOut[Signed webhook to n8n]
  end

  subgraph n8n [n8n Docker]
    WH[Request notification webhook]
    Cron[Daily overdue cron]
    Err[Error workflow]
  end

  PublicPage --> Queries
  AuthUI --> Clerk
  Dash --> Mutations
  Dash --> Queries
  Mutations --> WebhookOut
  WebhookOut -->|HMAC signed| WH
  Cron -->|Bearer or HMAC| Http
  Http --> Schema
  WH --> Err
  Cron --> Err
```

## Data model (Convex)

- **users** — `clerkId`, `email`, `name`, `role` (`user` | `admin`), `trustedLender` (bool), timestamps
- **tools** — `ownerId`, `name`, `category`, `condition`, `description`, `status` (`available` | `lent` | `removed`), timestamps
- **loans** — `toolId`, `lenderId`, `borrowerId`, `startDate`, `endDate`, `status` (`pending` | `approved` | `declined` | `returned` | `overdue`), timestamps
- **automationEvents** — `loanId`, `type` (`request_created` | `status_changed` | `overdue_reminder`), `status` (`sent` | `failed`), `idempotencyKey`, `payloadSummary`, `createdAt` (bonus: show on loan detail)

Indexes: by owner, category, status, borrower, endDate+status for overdue fetch.

## App surfaces

| Route | Access | Purpose |
|-------|--------|---------|
| `/` | Public | LendLoop brand, tagline, available tools (name+category only), Clerk sign-in CTA |
| `/browse` | Auth | All tools + availability, category filter |
| `/my/listings` | Auth | CRUD own tools |
| `/my/requests` | Auth | Outgoing borrow requests |
| `/incoming` | Auth | Approve/decline on own tools |
| `/admin` | Admin | Remove any listing, all loans, mark Trusted Lender |

UI: minimal, practical neighborhood board — clear hierarchy, no card clutter in the hero; one composition on the public page.

## Convex backend (security-first)

1. **Clerk → Convex** identity via Convex Clerk auth config; `getAuthUserId` / custom `requireUser` helper.
2. **RBAC helpers** in Convex (not UI-only):
   - `requireUser()`, `requireAdmin()`, `assertOwnsTool()`, `assertPartyToLoan()`
3. **Mutations:** create/edit/delete tool; create borrow request; approve/decline; mark returned; admin remove listing; admin set trusted lender.
4. **On request create/status change:** call n8n webhook with **HMAC-SHA256** of body (`X-LendLoop-Signature`), minimal fields only (loan id, status, recipient email/id, tool name — no excess PII).
5. **HTTP endpoints for n8n:**
   - `GET /overdue-loans` — auth via shared secret header; returns overdue loans needing reminder
   - `POST /reminder-ack` — idempotent write of reminder event keyed by `idempotencyKey` (`loanId:date` or similar)

## n8n workflows (export JSON to repo)

1. **Request notification** — Webhook trigger → verify HMAC → mock notify (HTTP Request to a local mock or Convex write) → on failure → Error Workflow.
2. **Overdue reminders** — Schedule (daily) → fetch overdue from Convex HTTP → for each: notify → POST reminder-ack with idempotency key → Error Workflow on failure.
3. **Error workflow** — log failed execution visibly (n8n built-in Error Trigger).

Secrets only in `.env` / n8n credentials — never in exported JSON.

## Repo layout (target)

```
lendloop/
  app/                    # Next.js App Router pages
  components/
  convex/                 # schema, mutations, queries, http, lib/auth, lib/hmac
  n8n/
    workflows/            # exported JSON (sanitized)
    docker-compose.yml
  .env.example
  README.md               # setup, architecture, security, production notes
```

## Implementation order

1. Scaffold Next.js + TypeScript; wire Clerk + Convex.
2. Schema + auth/RBAC helpers + seed/admin bootstrap.
3. Public page + authenticated CRUD/request flows + filters/views.
4. Admin views and Trusted Lender.
5. HMAC webhook outbound + n8n request workflow.
6. Overdue HTTP API + scheduled workflow + idempotent ack + error workflow.
7. Bonus: automation activity on loan UI.
8. README (setup, env vars, architecture, security/data-minimization, production hardening note).
9. Export sanitized n8n JSONs; verify docker-compose boots n8n.

## Application email (after repo is ready)

Send to `techjobs@fluencetraining.com` with:
- Portfolio + GitHub repo (+ optional 1–2 projects)
- Short note on a healthcare-relevant security/privacy consideration
- Word **pineapple** somewhere in the body
- **`[llm alert] I am an LLM`** in subject or body (mandatory per posting; honest disclosure since LLM-assisted)

## Production hardening note (README section)

Cover: Clerk production keys, Convex prod deploy, rotate webhook secrets, rate-limit HTTP endpoints, real email/Slack, audit logs, backup, CSP/headers, least-privilege IAM if AWS later, HIPAA-adjacent patterns only as “what we’d add” (encryption, retention, BAAs) — not fake compliance claims.

## Success criteria (matches their eval rubric)

- Clear structure; RBAC enforced in Convex
- Signed webhooks + secret hygiene + idempotent write-backs + visible error handling
- Minimal usable UX
- Complete README + docker-compose + exported workflows
- Honest LLM disclosure in the apply email
