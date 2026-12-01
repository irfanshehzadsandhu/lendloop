"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { sendSignedWebhook } from "./lib/webhook";

/**
 * Called by the scheduler when a loan request is created or changes status.
 * Sends a minimal HMAC-signed payload to n8n.
 */
export const notifyRequestChange = internalAction({
  args: {
    loanId: v.id("loans"),
    event: v.union(v.literal("request_created"), v.literal("status_changed")),
  },
  handler: async (ctx, args) => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;

    const details = await ctx.runQuery(
      internal.automation.getLoanNotifyDetails,
      { loanId: args.loanId },
    );
    if (!details) return;

    const recipientEmail =
      args.event === "request_created"
        ? details.lenderEmail
        : details.borrowerEmail;

    const payload = {
      event: args.event,
      loanId: args.loanId as string,
      toolName: details.toolName,
      status: details.status,
      recipientEmail,
      startDate: details.startDate,
      endDate: details.endDate,
    };

    const idempotencyKey = `${args.event}:${args.loanId}:${details.status}:${details.updatedAt}`;

    if (!webhookUrl || !secret) {
      await ctx.runMutation(internal.automation.recordEvent, {
        loanId: args.loanId,
        type: args.event,
        status: "sent",
        idempotencyKey,
        payloadSummary: `[mock] ${args.event} → ${recipientEmail} (${details.toolName})`,
      });
      return;
    }

    try {
      const result = await sendSignedWebhook(webhookUrl, secret, payload);
      await ctx.runMutation(internal.automation.recordEvent, {
        loanId: args.loanId,
        type: args.event,
        status: result.ok ? "sent" : "failed",
        idempotencyKey,
        payloadSummary: result.ok
          ? `Notified ${recipientEmail} about ${args.event}`
          : `Webhook failed (${result.status}): ${result.body.slice(0, 200)}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown error";
      await ctx.runMutation(internal.automation.recordEvent, {
        loanId: args.loanId,
        type: args.event,
        status: "failed",
        idempotencyKey,
        payloadSummary: `Webhook error: ${message}`,
      });
      throw err;
    }
  },
});
