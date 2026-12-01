import { signPayload } from "./hmac";

/**
 * Minimal, data-minimized payload for n8n request notifications.
 * Only fields the workflow needs — no owner addresses, phone, etc.
 */
export type RequestNotificationPayload = {
  event: "request_created" | "status_changed";
  loanId: string;
  toolName: string;
  status: string;
  recipientEmail: string;
  startDate: string;
  endDate: string;
};

export async function sendSignedWebhook(
  url: string,
  secret: string,
  payload: RequestNotificationPayload,
): Promise<{ ok: boolean; status: number; body: string }> {
  const body = JSON.stringify(payload);
  const signature = await signPayload(secret, body);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-LendLoop-Signature": signature,
    },
    body,
  });

  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text };
}
