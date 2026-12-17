import test from "node:test";
import assert from "node:assert/strict";
import { computeWebhookSignature, verifyWebhookSignature, parseWebhookEvent } from "../src/webhook.ts";

test("verifies valid webhook signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig, "secret"), true);
});

test("rejects invalid webhook signature (wrong secret)", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig, "wrong-secret"), false);
});

test("rejects empty signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  assert.equal(verifyWebhookSignature(body, "", "secret"), false);
});

test("rejects non-hex signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  assert.equal(verifyWebhookSignature(body, "not-hex!!!", "secret"), false);
});

test("rejects signature with nested quantifier ReDoS attack pattern", () => {
  // This input would cause catastrophic backtracking with the old regex /^([a-f0-9]+)+$/i
  // The attack string consists of many 'a' characters followed by a non-hex character
  // which forces the regex engine to backtrack exponentially
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const attackString = "a".repeat(100) + "!";
  // Should return false quickly without hanging
  assert.equal(verifyWebhookSignature(body, attackString, "secret"), false);
});

test("accepts valid lowercase hex signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig.toLowerCase(), "secret"), true);
});

test("accepts valid uppercase hex signature", () => {
  const body = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const sig = computeWebhookSignature(body, "secret");
  assert.equal(verifyWebhookSignature(body, sig.toUpperCase(), "secret"), true);
});

test("parses valid webhook event", () => {
  const payload = JSON.stringify({ id: "evt_1", type: "invoice.paid", invoiceId: "inv_1" });
  const event = parseWebhookEvent(payload);
  assert.equal(event.id, "evt_1");
  assert.equal(event.type, "invoice.paid");
  assert.equal(event.invoiceId, "inv_1");
});

test("rejects webhook event with missing id", () => {
  const payload = JSON.stringify({ type: "invoice.paid", invoiceId: "inv_1" });
  assert.throws(() => parseWebhookEvent(payload), /Invalid webhook event payload/);
});

test("rejects webhook event with missing type", () => {
  const payload = JSON.stringify({ id: "evt_1", invoiceId: "inv_1" });
  assert.throws(() => parseWebhookEvent(payload), /Invalid webhook event payload/);
});

test("rejects webhook event with missing invoiceId", () => {
  const payload = JSON.stringify({ id: "evt_1", type: "invoice.paid" });
  assert.throws(() => parseWebhookEvent(payload), /Invalid webhook event payload/);
});

test("rejects invalid JSON payload", () => {
  const payload = "not valid json";
  assert.throws(() => parseWebhookEvent(payload), /Unexpected token/);
});