import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { requireUser } from "./lib/auth";

export const getLoanNotifyDetails = internalQuery({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return null;
    const tool = await ctx.db.get(loan.toolId);
    const lender = await ctx.db.get(loan.lenderId);
    const borrower = await ctx.db.get(loan.borrowerId);
    return {
      toolName: tool?.name ?? "Unknown",
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      updatedAt: loan.updatedAt,
      lenderEmail: lender?.email ?? "",
      borrowerEmail: borrower?.email ?? "",
    };
  },
});

export const recordEvent = internalMutation({
  args: {
    loanId: v.id("loans"),
    type: v.union(
      v.literal("request_created"),
      v.literal("status_changed"),
      v.literal("overdue_reminder"),
      v.literal("mock_notification"),
    ),
    status: v.union(v.literal("sent"), v.literal("failed")),
    idempotencyKey: v.string(),
    payloadSummary: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      return existing._id;
    }

    return await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      type: args.type,
      status: args.status,
      idempotencyKey: args.idempotencyKey,
      payloadSummary: args.payloadSummary,
      createdAt: Date.now(),
    });
  },
});

/**
 * Idempotent reminder acknowledgement from n8n (via HTTP after shared-secret check).
 * Key format: overdue_reminder:{loanId}:{YYYY-MM-DD}
 */
export const ackReminderInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    payloadSummary: v.string(),
    status: v.optional(v.union(v.literal("sent"), v.literal("failed"))),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      return { id: existing._id, created: false };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    const id = await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      type: "overdue_reminder",
      status: args.status ?? "sent",
      idempotencyKey: args.idempotencyKey,
      payloadSummary: args.payloadSummary,
      createdAt: Date.now(),
    });

    return { id, created: true };
  },
});

export const ackReminder = mutation({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    payloadSummary: v.string(),
    status: v.optional(v.union(v.literal("sent"), v.literal("failed"))),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (
      loan.lenderId !== user._id &&
      loan.borrowerId !== user._id &&
      user.role !== "admin"
    ) {
      throw new Error("Forbidden");
    }

    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      return { id: existing._id, created: false };
    }

    const id = await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      type: "overdue_reminder",
      status: args.status ?? "sent",
      idempotencyKey: args.idempotencyKey,
      payloadSummary: args.payloadSummary,
      createdAt: Date.now(),
    });

    return { id, created: true };
  },
});

export const eventsForLoan = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return [];
    if (
      loan.lenderId !== user._id &&
      loan.borrowerId !== user._id &&
      user.role !== "admin"
    ) {
      throw new Error("Forbidden");
    }
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .collect();
    return events.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listOverdueInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "overdue"))
      .collect();
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const due = [
      ...overdue,
      ...approved.filter((l) => l.endDate < today),
    ];

    const seen = new Set<string>();
    const unique = due.filter((l) => {
      if (seen.has(l._id)) return false;
      seen.add(l._id);
      return true;
    });

    return Promise.all(
      unique.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        const borrower = await ctx.db.get(loan.borrowerId);
        return {
          loanId: loan._id,
          toolName: tool?.name ?? "Unknown",
          borrowerEmail: borrower?.email ?? "",
          borrowerName: borrower?.name ?? "",
          endDate: loan.endDate,
          status: loan.status,
        };
      }),
    );
  },
});
