import { QueryCtx, MutationCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export async function getIdentityOrNull(ctx: Ctx) {
  return await ctx.auth.getUserIdentity();
}

export async function requireIdentity(ctx: Ctx) {
  const identity = await getIdentityOrNull(ctx);
  if (!identity) {
    throw new Error("Unauthorized: sign in required");
  }
  return identity;
}

export async function getCurrentUserOrNull(
  ctx: Ctx,
): Promise<Doc<"users"> | null> {
  const identity = await getIdentityOrNull(ctx);
  if (!identity) return null;

  const clerkId = identity.subject;
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
    .unique();
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  await requireIdentity(ctx);
  const user = await getCurrentUserOrNull(ctx);
  if (!user) {
    throw new Error("Unauthorized: user profile not found. Call ensureUser first.");
  }
  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw new Error("Forbidden: admin role required");
  }
  return user;
}

export async function assertOwnsTool(
  ctx: Ctx,
  toolId: Id<"tools">,
  userId: Id<"users">,
): Promise<Doc<"tools">> {
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.status === "removed") {
    throw new Error("Tool not found");
  }
  if (tool.ownerId !== userId) {
    throw new Error("Forbidden: you do not own this tool");
  }
  return tool;
}

export async function assertPartyToLoan(
  ctx: Ctx,
  loanId: Id<"loans">,
  userId: Id<"users">,
): Promise<Doc<"loans">> {
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan not found");
  }
  if (loan.lenderId !== userId && loan.borrowerId !== userId) {
    throw new Error("Forbidden: not a party to this loan");
  }
  return loan;
}

export function isAdminEmail(email: string): boolean {
  const allowlist = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.toLowerCase());
}
