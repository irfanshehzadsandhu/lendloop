import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getCurrentUserOrNull,
  isAdminEmail,
  requireAdmin,
  requireIdentity,
  requireUser,
} from "./lib/auth";

/** Upsert the signed-in Clerk user into Convex. Admin if email is in ADMIN_EMAILS. */
export const ensureUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const clerkId = identity.subject;
    const email = identity.email ?? `${clerkId}@unknown.local`;
    const fromParts = [identity.givenName, identity.familyName]
      .filter(Boolean)
      .join(" ");
    const name = identity.name || fromParts || email.split("@")[0];

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
      .unique();

    const now = Date.now();
    const shouldBeAdmin = isAdminEmail(email);

    if (existing) {
      await ctx.db.patch(existing._id, {
        email,
        name,
        role: shouldBeAdmin ? "admin" : existing.role,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId,
      email,
      name,
      role: shouldBeAdmin ? "admin" : "user",
      trustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    return await getCurrentUserOrNull(ctx);
  },
});

export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("users").collect();
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");
    await ctx.db.patch(args.userId, {
      trustedLender: args.trusted,
      updatedAt: Date.now(),
    });
  },
});

export const getUserPublic = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      trustedLender: user.trustedLender,
      role: user.role,
    };
  },
});
