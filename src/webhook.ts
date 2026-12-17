import { createHmac, timingSafeEqual } from "node:crypto";

export interface WebhookEvent {
  readonly id: string;
  readonly type: string;
  readonly invoiceId: string;
}

export function computeWebhookSignature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function verifyWebhookSignature(payload: string, signatureHex: string, secret: string): boolean {
  if (!signatureHex || !/^[a-f0-9]+$/i.test(signatureHex)) {
    return false;
  }
  const expected = Buffer.from(computeWebhookSignature(payload, secret), "hex");
  const provided = Buffer.from(signatureHex, "hex");
  if (expected.length !== provided.length) {
    return false;
  }
  return timingSafeEqual(expected, provided);
}

export function parseWebhookEvent(payload: string): WebhookEvent {
  const parsed = JSON.parse(payload) as Partial<WebhookEvent>;
  if (!parsed.id || !parsed.type || !parsed.invoiceId) {
    throw new Error("Invalid webhook event payload");
  }
  return {
    id: parsed.id,
    type: parsed.type,
    invoiceId: parsed.invoiceId
  };
}
