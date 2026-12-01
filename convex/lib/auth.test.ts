import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { isAdminEmail } from "./auth";

describe("isAdminEmail", () => {
  const previous = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    process.env.ADMIN_EMAILS = "admin@example.com, Other@Example.com";
  });

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.ADMIN_EMAILS;
    } else {
      process.env.ADMIN_EMAILS = previous;
    }
  });

  it("matches allowlisted emails case-insensitively", () => {
    expect(isAdminEmail("admin@example.com")).toBe(true);
    expect(isAdminEmail("ADMIN@example.com")).toBe(true);
    expect(isAdminEmail("other@example.com")).toBe(true);
  });

  it("rejects emails not on the allowlist", () => {
    expect(isAdminEmail("user@example.com")).toBe(false);
  });

  it("returns false when ADMIN_EMAILS is empty", () => {
    process.env.ADMIN_EMAILS = "";
    expect(isAdminEmail("admin@example.com")).toBe(false);
  });
});
