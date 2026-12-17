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

test("FLAT500 promo discount does not exceed small order subtotal", () => {
  const result = calculateInvoiceTotal({
    items: [{ sku: "basic", unitPriceCents: 300, quantity: 1 }],
    region: "US_CA",
    promoCode: "FLAT500"
  });
  // Discount should be capped at subtotal (300), not flat 500
  assert.equal(result.subtotalCents, 300);
  assert.equal(result.discountCents, 300);
  assert.equal(result.taxCents, 0);
  assert.equal(result.totalCents, 0);
});
