import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { assertOwnsTool, requireAdmin, requireUser } from "./lib/auth";
import { Id } from "./_generated/dataModel";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidDateRange(start: string, end: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return false;
  }
  return start <= end;
}

async function scheduleNotify(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: { scheduler: { runAfter: (...args: any[]) => Promise<any> } },
  loanId: Id<"loans">,
  event: "request_created" | "status_changed",
) {
  await ctx.scheduler.runAfter(
    0,
    internal.automationActions.notifyRequestChange,
    { loanId, event },
  );
}

export const createRequest = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") throw new Error("Tool not found");
    if (tool.status !== "available") throw new Error("Tool is not available");
    if (tool.ownerId === user._id) {
      throw new Error("Cannot borrow your own tool");
    }
    if (!isValidDateRange(args.startDate, args.endDate)) {
      throw new Error("Invalid date range");
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      lenderId: tool.ownerId,
      borrowerId: user._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await scheduleNotify(ctx, loanId, "request_created");
    return loanId;
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (loan.lenderId !== user._id) {
      throw new Error("Forbidden: only the lender can approve");
    }
    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be approved");
    }

    await assertOwnsTool(ctx, loan.toolId, user._id);

    // Decline other pending requests for same tool overlapping? Keep simple: mark tool lent.
    await ctx.db.patch(args.loanId, {
      status: "approved",
      updatedAt: Date.now(),
    });
    await ctx.db.patch(loan.toolId, {
      status: "lent",
      updatedAt: Date.now(),
    });

    await scheduleNotify(ctx, args.loanId, "status_changed");
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (loan.lenderId !== user._id) {
      throw new Error("Forbidden: only the lender can decline");
    }
    if (loan.status !== "pending") {
      throw new Error("Only pending requests can be declined");
    }

    await ctx.db.patch(args.loanId, {
      status: "declined",
      updatedAt: Date.now(),
    });

    await scheduleNotify(ctx, args.loanId, "status_changed");
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (loan.lenderId !== user._id) {
      throw new Error("Forbidden: only the lender can mark returned");
    }
    if (loan.status !== "approved" && loan.status !== "overdue") {
      throw new Error("Loan is not active");
    }

    await ctx.db.patch(args.loanId, {
      status: "returned",
      updatedAt: Date.now(),
    });
    await ctx.db.patch(loan.toolId, {
      status: "available",
      updatedAt: Date.now(),
    });

    await scheduleNotify(ctx, args.loanId, "status_changed");
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const incomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .collect();

    return await enrichLoans(ctx, loans);
  },
});

export const listAllAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").collect();
    return await enrichLoans(ctx, loans);
  },
});

export const getLoanWithActivity = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return null;

    const isParty =
      loan.lenderId === user._id || loan.borrowerId === user._id;
    if (!isParty && user.role !== "admin") {
      throw new Error("Forbidden");
    }

    const [enriched] = await enrichLoans(ctx, [loan]);
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .collect();

    return {
      ...enriched,
      automationEvents: events.sort((a, b) => b.createdAt - a.createdAt),
    };
  },
});

async function enrichLoans(
  ctx: { db: { get: (id: Id<"tools"> | Id<"users">) => Promise<unknown> } },
  loans: Array<{
    _id: Id<"loans">;
    toolId: Id<"tools">;
    lenderId: Id<"users">;
    borrowerId: Id<"users">;
    startDate: string;
    endDate: string;
    status: string;
    createdAt: number;
    updatedAt: number;
  }>,
) {
  return Promise.all(
    loans.map(async (loan) => {
      const tool = (await ctx.db.get(loan.toolId)) as {
        name: string;
        category: string;
      } | null;
      const lender = (await ctx.db.get(loan.lenderId)) as {
        name: string;
        trustedLender: boolean;
      } | null;
      const borrower = (await ctx.db.get(loan.borrowerId)) as {
        name: string;
        email: string;
      } | null;
      return {
        ...loan,
        toolName: tool?.name ?? "Unknown",
        toolCategory: tool?.category ?? "other",
        lenderName: lender?.name ?? "Neighbor",
        trustedLender: lender?.trustedLender ?? false,
        borrowerName: borrower?.name ?? "Neighbor",
        borrowerEmail: borrower?.email ?? "",
      };
    }),
  );
}

/** Internal: mark approved loans past endDate as overdue (used by HTTP/cron path too). */
export const markOverdueInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    const today = todayISO();
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    let count = 0;
    for (const loan of approved) {
      if (loan.endDate < today) {
        await ctx.db.patch(loan._id, {
          status: "overdue",
          updatedAt: Date.now(),
        });
        count++;
      }
    }
    return count;
  },
});
