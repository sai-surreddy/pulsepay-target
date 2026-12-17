import test from "node:test";
import assert from "node:assert/strict";
import { calculateInvoiceTotal } from "../src/invoice.ts";
import { computeWebhookSignature, verifyWebhookSignature } from "../src/webhook.ts";

test("calculates regional invoice total cleanly", () => {
  const result = calculateInvoiceTotal({
    items: [{ sku: "pro-plan", unitPriceCents: 2000, quantity: 2 }],
    region: "US_CA"
  });
  assert.equal(result.subtotalCents, 4000);
  assert.equal(result.taxCents, 330);
  assert.equal(result.totalCents, 4330);
});

test("verifies valid webhook signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig, "secret"), true);
});

test("rejects short hex signature with 401 instead of crashing", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  // Short hex string (3 chars) instead of full 64-char SHA256 hex
  assert.equal(verifyWebhookSignature(body, "abc", "secret"), false);
  // Empty string
  assert.equal(verifyWebhookSignature(body, "", "secret"), false);
  // Non-hex characters
  assert.equal(verifyWebhookSignature(body, "xyz", "secret"), false);
  // Correct length but wrong signature
  const wrongSig = "0".repeat(64);
  assert.equal(verifyWebhookSignature(body, wrongSig, "secret"), false);
});
