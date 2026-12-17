import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { applyPromoDiscount, calculateInvoiceTotal, type InvoiceRequest } from "./invoice.ts";
import { parseWebhookEvent, verifyWebhookSignature } from "./webhook.ts";

const DEFAULT_WEBHOOK_SECRET = process.env.PULSEPAY_WEBHOOK_SECRET ?? "pulsepay-dev-secret";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

export function createPulsePayServer(webhookSecret = DEFAULT_WEBHOOK_SECRET) {
  return createServer(async (req, res) => {
    try {
      const url = req.url ?? "/";
      if (req.method === "GET" && url === "/health") {
        sendJson(res, 200, { ok: true, service: "pulsepay" });
        return;
      }

      if (req.method === "POST" && url === "/api/invoices/calculate") {
        const payload = JSON.parse(await readBody(req)) as InvoiceRequest;
        sendJson(res, 200, calculateInvoiceTotal(payload));
        return;
      }

      if (req.method === "POST" && url === "/api/promos/apply") {
        const payload = JSON.parse(await readBody(req)) as { subtotalCents: number; promoCode?: string };
        const discountCents = applyPromoDiscount(payload.subtotalCents, payload.promoCode);
        sendJson(res, 200, {
          subtotalCents: payload.subtotalCents,
          discountCents,
          finalCents: Math.max(0, payload.subtotalCents - discountCents)
        });
        return;
      }

      if (req.method === "POST" && url === "/api/webhooks/verify") {
        const raw = await readBody(req);
        const signature = String(req.headers["x-pulsepay-signature"] ?? "");
        if (!verifyWebhookSignature(raw, signature, webhookSecret)) {
          sendJson(res, 401, { ok: false, error: "Invalid signature" });
          return;
        }
        const event = parseWebhookEvent(raw);
        sendJson(res, 200, { ok: true, event });
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal server error";
      sendJson(res, 500, { error: message });
    }
  });
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  const port = Number(process.env.PORT ?? 4099);
  createPulsePayServer().listen(port, () => {
    console.log(`PulsePay server listening on ${port}`);
  });
}
