import { describe, expect, it } from "vitest";
import { signPayload, verifySignature } from "../convex/lib/hmac";

describe("HMAC helpers", () => {
  const secret = "test-webhook-secret";
  const body = JSON.stringify({
    event: "request_created",
    loanId: "loan123",
    toolName: "Drill",
  });

  it("signs a payload deterministically", async () => {
    const a = await signPayload(secret, body);
    const b = await signPayload(secret, body);
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("verifies a valid signature", async () => {
    const signature = await signPayload(secret, body);
    expect(await verifySignature(secret, body, signature)).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const signature = await signPayload(secret, body);
    expect(
      await verifySignature(secret, body + " ", signature),
    ).toBe(false);
  });

  it("rejects a wrong secret", async () => {
    const signature = await signPayload(secret, body);
    expect(await verifySignature("other-secret", body, signature)).toBe(false);
  });

  it("rejects truncated signatures", async () => {
    const signature = await signPayload(secret, body);
    expect(await verifySignature(secret, body, signature.slice(0, 10))).toBe(
      false,
    );
  });
});
