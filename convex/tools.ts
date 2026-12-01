import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwnsTool, requireAdmin, requireUser } from "./lib/auth";
import { toolCategories, toolConditions } from "./schema";

export const listAvailablePublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .collect();
    // Public view: name + category only — no owner details
    return tools.map((t) => ({
      _id: t._id,
      name: t.name,
      category: t.category,
    }));
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(toolCategories),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    let tools;
    if (args.category) {
      tools = await ctx.db
        .query("tools")
        .withIndex("by_status_category", (q) =>
          q.eq("status", "available").eq("category", args.category!),
        )
        .collect();
      // Also include lent tools in that category for availability display
      const lent = await ctx.db
        .query("tools")
        .withIndex("by_status_category", (q) =>
          q.eq("status", "lent").eq("category", args.category!),
        )
        .collect();
      tools = [...tools, ...lent];
    } else {
      const available = await ctx.db
        .query("tools")
        .withIndex("by_status", (q) => q.eq("status", "available"))
        .collect();
      const lent = await ctx.db
        .query("tools")
        .withIndex("by_status", (q) => q.eq("status", "lent"))
        .collect();
      tools = [...available, ...lent];
    }

    const withOwners = await Promise.all(
      tools.map(async (t) => {
        const owner = await ctx.db.get(t.ownerId);
        return {
          ...t,
          ownerName: owner?.name ?? "Neighbor",
          trustedLender: owner?.trustedLender ?? false,
        };
      }),
    );

    return withOwners.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    return tools
      .filter((t) => t.status !== "removed")
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: toolCategories,
    condition: toolConditions,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    const description = args.description.trim();
    if (!name) throw new Error("Name is required");
    if (description.length > 500) throw new Error("Description too long");

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name,
      category: args.category,
      condition: args.condition,
      description,
      status: "available",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: toolCategories,
    condition: toolConditions,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await assertOwnsTool(ctx, args.toolId, user._id);

    const name = args.name.trim();
    const description = args.description.trim();
    if (!name) throw new Error("Name is required");

    await ctx.db.patch(args.toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await assertOwnsTool(ctx, args.toolId, user._id);

    await ctx.db.patch(args.toolId, {
      status: "removed",
      updatedAt: Date.now(),
    });
  },
});

/** Admin can remove any listing. */
export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    await ctx.db.patch(args.toolId, {
      status: "removed",
      updatedAt: Date.now(),
    });
  },
});
