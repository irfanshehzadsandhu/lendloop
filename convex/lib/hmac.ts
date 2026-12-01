/**
 * HMAC-SHA256 helpers using Web Crypto (available in Convex actions / Node).
 */

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signPayload(
  secret: string,
  body: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );
  return toHex(signature);
}

export async function verifySignature(
  secret: string,
  body: string,
  providedHex: string,
): Promise<boolean> {
  const expected = await signPayload(secret, body);
  if (expected.length !== providedHex.length) return false;
  // Constant-time-ish compare
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ providedHex.charCodeAt(i);
  }
  return mismatch === 0;
}
