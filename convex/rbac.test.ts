import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

function identity(subject: string, email: string, name: string) {
  return { subject, email, name, issuer: "https://example.clerk.accounts.dev" };
}

describe("LendLoop RBAC + lending flows", () => {
  const previousAdmin = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    process.env.ADMIN_EMAILS = "admin@lendloop.test";
  });

  afterEach(() => {
    if (previousAdmin === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdmin;
  });

  it("public list hides owner details", async () => {
    const t = convexTest(schema, modules);
    const asOwner = t.withIdentity(
      identity("clerk_owner", "owner@lendloop.test", "Owner"),
    );
    await asOwner.mutation(api.users.ensureUser, {});
    await asOwner.mutation(api.tools.create, {
      name: "Lawn mower",
      category: "garden",
      condition: "good",
      description: "Electric mower",
    });

    const publicTools = await t.query(api.tools.listAvailablePublic, {});
    expect(publicTools).toHaveLength(1);
    expect(publicTools[0]).toEqual({
      _id: publicTools[0]._id,
      name: "Lawn mower",
      category: "garden",
    });
    expect(publicTools[0]).not.toHaveProperty("ownerId");
    expect(publicTools[0]).not.toHaveProperty("description");
  });

  it("users can only delete their own listings", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity(
      identity("clerk_alice", "alice@lendloop.test", "Alice"),
    );
    const asBob = t.withIdentity(
      identity("clerk_bob", "bob@lendloop.test", "Bob"),
    );

    await asAlice.mutation(api.users.ensureUser, {});
    await asBob.mutation(api.users.ensureUser, {});

    const toolId = await asAlice.mutation(api.tools.create, {
      name: "Drill",
      category: "power_tools",
      condition: "new",
      description: "18V drill",
    });

    await expect(
      asBob.mutation(api.tools.remove, { toolId }),
    ).rejects.toThrow(/do not own/i);

    await asAlice.mutation(api.tools.remove, { toolId });
    const listings = await asAlice.query(api.tools.myListings, {});
    expect(listings).toHaveLength(0);
  });

  it("admin can remove any listing and mark trusted lender", async () => {
    const t = convexTest(schema, modules);
    const asAdmin = t.withIdentity(
      identity("clerk_admin", "admin@lendloop.test", "Admin"),
    );
    const asUser = t.withIdentity(
      identity("clerk_user", "user@lendloop.test", "User"),
    );

    await asAdmin.mutation(api.users.ensureUser, {});
    await asUser.mutation(api.users.ensureUser, {});

    const admin = await asAdmin.query(api.users.me, {});
    expect(admin?.role).toBe("admin");

    const toolId = await asUser.mutation(api.tools.create, {
      name: "Tent",
      category: "camping",
      condition: "fair",
      description: "2-person",
    });

    const user = await asUser.query(api.users.me, {});
    expect(user).not.toBeNull();

    await asAdmin.mutation(api.users.setTrustedLender, {
      userId: user!._id,
      trusted: true,
    });

    await expect(
      asUser.mutation(api.users.setTrustedLender, {
        userId: user!._id,
        trusted: false,
      }),
    ).rejects.toThrow(/admin/i);

    await asAdmin.mutation(api.tools.adminRemove, { toolId });
    const publicTools = await t.query(api.tools.listAvailablePublic, {});
    expect(publicTools).toHaveLength(0);
  });

  it("borrow request approve/decline/return enforces lender rights", async () => {
    const t = convexTest(schema, modules);
    const asLender = t.withIdentity(
      identity("clerk_lender", "lender@lendloop.test", "Lender"),
    );
    const asBorrower = t.withIdentity(
      identity("clerk_borrower", "borrower@lendloop.test", "Borrower"),
    );
    const asStranger = t.withIdentity(
      identity("clerk_stranger", "stranger@lendloop.test", "Stranger"),
    );

    await asLender.mutation(api.users.ensureUser, {});
    await asBorrower.mutation(api.users.ensureUser, {});
    await asStranger.mutation(api.users.ensureUser, {});

    const toolId = await asLender.mutation(api.tools.create, {
      name: "Hedge trimmer",
      category: "garden",
      condition: "good",
      description: "Corded",
    });

    await expect(
      asLender.mutation(api.loans.createRequest, {
        toolId,
        startDate: "2026-12-01",
        endDate: "2026-12-05",
      }),
    ).rejects.toThrow(/own tool/i);

    const loanId = await asBorrower.mutation(api.loans.createRequest, {
      toolId,
      startDate: "2026-12-01",
      endDate: "2026-12-05",
    });

    await expect(
      asStranger.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow(/lender/i);

    await asLender.mutation(api.loans.approve, { loanId });

    const browse = await asBorrower.query(api.tools.listAuthenticated, {});
    const tool = browse.find((item) => item._id === toolId);
    expect(tool?.status).toBe("lent");

    await asLender.mutation(api.loans.markReturned, { loanId });
    const after = await asLender.query(api.tools.myListings, {});
    expect(after[0]?.status).toBe("available");
  });

  it("ack reminder is idempotent", async () => {
    const t = convexTest(schema, modules);
    const asLender = t.withIdentity(
      identity("clerk_lender2", "lender2@lendloop.test", "Lender2"),
    );
    const asBorrower = t.withIdentity(
      identity("clerk_borrower2", "borrower2@lendloop.test", "Borrower2"),
    );

    await asLender.mutation(api.users.ensureUser, {});
    await asBorrower.mutation(api.users.ensureUser, {});

    const toolId = await asLender.mutation(api.tools.create, {
      name: "Ladder",
      category: "other",
      condition: "good",
      description: "6ft",
    });

    const loanId = await asBorrower.mutation(api.loans.createRequest, {
      toolId,
      startDate: "2026-11-01",
      endDate: "2026-11-02",
    });
    await asLender.mutation(api.loans.approve, { loanId });

    const key = `overdue_reminder:${loanId}:2026-12-01`;
    const first = await t.mutation(internal.automation.ackReminderInternal, {
      loanId,
      idempotencyKey: key,
      payloadSummary: "Reminder sent",
      status: "sent",
    });
    const second = await t.mutation(internal.automation.ackReminderInternal, {
      loanId,
      idempotencyKey: key,
      payloadSummary: "Reminder sent again",
      status: "sent",
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.id).toBe(first.id);

    const events = await asBorrower.query(api.automation.eventsForLoan, {
      loanId,
    });
    expect(events.filter((e) => e.type === "overdue_reminder")).toHaveLength(1);
  });

  it("marks approved past-due loans as overdue", async () => {
    const t = convexTest(schema, modules);
    const asLender = t.withIdentity(
      identity("clerk_lender3", "lender3@lendloop.test", "Lender3"),
    );
    const asBorrower = t.withIdentity(
      identity("clerk_borrower3", "borrower3@lendloop.test", "Borrower3"),
    );

    await asLender.mutation(api.users.ensureUser, {});
    await asBorrower.mutation(api.users.ensureUser, {});

    const toolId = await asLender.mutation(api.tools.create, {
      name: "Rake",
      category: "garden",
      condition: "worn",
      description: "Leaf rake",
    });

    const loanId = await asBorrower.mutation(api.loans.createRequest, {
      toolId,
      startDate: "2026-10-01",
      endDate: "2026-10-05",
    });
    await asLender.mutation(api.loans.approve, { loanId });

    const count = await t.mutation(internal.loans.markOverdueInternal, {});
    expect(count).toBeGreaterThanOrEqual(1);

    const overdue = await t.query(internal.automation.listOverdueInternal, {});
    expect(overdue.some((l) => l.loanId === loanId)).toBe(true);
  });
});
