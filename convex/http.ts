import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { verifySignature } from "./lib/hmac";

const http = httpRouter();

function unauthorized() {
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

function getServiceSecret(): string | undefined {
  return process.env.N8N_SERVICE_SECRET ?? process.env.N8N_WEBHOOK_SECRET;
}

async function authorizeService(req: Request, rawBody: string): Promise<boolean> {
  const secret = getServiceSecret();
  if (!secret) return false;

  const bearer = req.headers.get("Authorization");
  if (bearer?.startsWith("Bearer ") && bearer.slice(7) === secret) {
    return true;
  }

  const signature = req.headers.get("X-LendLoop-Signature");
  if (signature && rawBody) {
    return await verifySignature(secret, rawBody, signature);
  }

  return false;
}

/**
 * GET /overdue-loans
 * n8n scheduled workflow fetches overdue loans.
 * Auth: Authorization: Bearer <N8N_SERVICE_SECRET>
 */
http.route({
  path: "/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    // GET has no body — require Bearer token
    const secret = getServiceSecret();
    const bearer = req.headers.get("Authorization");
    const authorized =
      !!secret && bearer?.startsWith("Bearer ") && bearer.slice(7) === secret;

    if (!authorized) {
      return unauthorized();
    }

    // Mark approved-past-due as overdue before listing
    await ctx.runMutation(internal.loans.markOverdueInternal, {});

    const loans = await ctx.runQuery(internal.automation.listOverdueInternal, {});

    return new Response(JSON.stringify({ loans, fetchedAt: Date.now() }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

/**
 * POST /reminder-ack
 * n8n writes reminder status back. Idempotent via idempotencyKey.
 * Auth: Bearer token or HMAC signature of body.
 */
http.route({
  path: "/reminder-ack",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const rawBody = await req.text();
    const authorized = await authorizeService(req, rawBody);
    if (!authorized) {
      return unauthorized();
    }

    let body: {
      loanId?: string;
      idempotencyKey?: string;
      payloadSummary?: string;
      status?: "sent" | "failed";
    };
    try {
      body = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!body.loanId || !body.idempotencyKey) {
      return new Response(
        JSON.stringify({ error: "loanId and idempotencyKey required" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const result = await ctx.runMutation(internal.automation.ackReminderInternal, {
      loanId: body.loanId as Id<"loans">,
      idempotencyKey: body.idempotencyKey,
      payloadSummary: body.payloadSummary ?? "Overdue reminder sent",
      status: body.status ?? "sent",
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

/**
 * POST /mock-notify
 * Optional sink for n8n mock notifications during local demo.
 * Verifies HMAC; records a mock_notification event when loanId present.
 */
http.route({
  path: "/mock-notify",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const rawBody = await req.text();
    const secret = process.env.N8N_WEBHOOK_SECRET;
    const signature = req.headers.get("X-LendLoop-Signature") ?? "";

    if (!secret || !(await verifySignature(secret, rawBody, signature))) {
      // Also accept service bearer for n8n → Convex mock writes
      const bearer = req.headers.get("Authorization");
      const service = getServiceSecret();
      if (
        !service ||
        !bearer?.startsWith("Bearer ") ||
        bearer.slice(7) !== service
      ) {
        return unauthorized();
      }
    }

    let body: {
      loanId?: string;
      message?: string;
      event?: string;
      recipientEmail?: string;
    };
    try {
      body = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    console.log("[LendLoop mock-notify]", body);

    if (body.loanId) {
      const day = new Date().toISOString().slice(0, 10);
      await ctx.runMutation(internal.automation.recordEvent, {
        loanId: body.loanId as Id<"loans">,
        type: "mock_notification",
        status: "sent",
        idempotencyKey: `mock:${body.loanId}:${body.event ?? "notify"}:${day}:${body.recipientEmail ?? ""}`,
        payloadSummary:
          body.message ??
          `Mock notify → ${body.recipientEmail ?? "unknown"} (${body.event ?? "event"})`,
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
