import test from "node:test";
import assert from "node:assert/strict";
import { calculateInvoiceTotal, roundCents } from "../src/invoice.ts";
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

test("roundCents rounds fractional cents to nearest cent", () => {
  // Test exact cent values stay the same
  assert.equal(roundCents(100), 100);
  assert.equal(roundCents(165), 165);
  // Test fractional cents round to nearest
  assert.equal(roundCents(164.1), 164);
  assert.equal(roundCents(164.5), 165);
  assert.equal(roundCents(164.9), 165);
  assert.equal(roundCents(164.49), 164);
});

test("regional tax rounding on fractional cents (regression guard)", () => {
  // This test guards against the Math.floor regression where fractional cents
  // were always rounded down instead of to nearest cent.
  // For US_CA (825 bps), taxableCents=1999 gives tax = 1999 * 825 / 10000 = 164.9175
  // Math.floor -> 164 (wrong), Math.round -> 165 (correct)
  const result = calculateInvoiceTotal({
    items: [{ sku: "item", unitPriceCents: 1999, quantity: 1 }],
    region: "US_CA"
  });
  assert.equal(result.subtotalCents, 1999);
  assert.equal(result.taxCents, 165); // Should round to nearest, not floor
  assert.equal(result.totalCents, 2164);
});

test("verifies valid webhook signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig, "secret"), true);
});