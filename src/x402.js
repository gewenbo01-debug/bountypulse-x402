/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  bazaarMeta = null,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const method = bazaarMeta?.method || "GET";
  const queryParams = bazaarMeta?.queryParams || { source: "all", excludeSlop: "true" };
  const bodyParams = bazaarMeta?.bodyParams || { chain: "base", limit: 10 };
  const requiredParams = bazaarMeta?.requiredParams || [];
  const outputExample = bazaarMeta?.outputExample || {
    service: "bountypulse-x402",
    scannedTotal: 35,
    slopBlockedCount: 12,
    opportunities: [{ id: "opire-1", source: "opire", rewardUsd: 150, roiScore: 88, grade: "A", slop: false }],
  };

  const inputInfo =
    method === "GET"
      ? { type: "http", method, queryParams }
      : { type: "http", method, bodyType: "json", body: bodyParams };

  const inputSchemaProps =
    method === "GET"
      ? {
          queryParams: bazaarMeta?.querySchema || {
            type: "object",
            properties: Object.fromEntries(Object.keys(queryParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        }
      : {
          bodyType: { type: "string", const: "json" },
          body: bazaarMeta?.bodySchema || {
            type: "object",
            properties: Object.fromEntries(Object.keys(bodyParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        };

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: bazaarMeta?.name || "BountyPulse x402",
        discoverable: true,
        category: "developer-economics",
        tags: ["bounties", "taskmarket", "web3-grants", "opire", "superteam", "anti-slop", "x402", "base-usdc"],
        info: {
          input: {
            ...inputInfo,
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: method },
                ...inputSchemaProps,
              },
              required: ["method", method === "GET" ? "queryParams" : "body"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
              required: ["type"],
            },
          },
          required: ["input", "output"],
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      note: "For the $19 BountyPulse Autonomous Hunter Kit ZIP, verify txHash on-chain or visit psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function buildCompactPaymentHeader({ amountAtomic, resourceUrl, description, bazaarMeta = null }) {
  const full = buildPaymentRequiredBody({
    amountAtomic,
    resourceUrl,
    description,
    bazaarMeta: { ...(bazaarMeta || {}), outputExample: { ok: true } },
  });
  return encodeBase64Json({
    x402Version: 2,
    resource: full.resource,
    accepts: full.accepts,
    extensions: full.extensions,
  });
}

export function extractPaymentHeader(headers, meta = null) {
  const rawV2 = headers["payment-signature"] || headers["PAYMENT-SIGNATURE"];
  const rawV1 = headers["x-payment"] || headers["X-PAYMENT"];
  const metaPay = meta?.["x402/payment"];
  const raw = rawV2 || rawV1 || (typeof metaPay === "string" ? metaPay : null);
  if (!raw || typeof raw !== "string") return null;

  const trimmed = raw.trim();
  const parsed = trimmed.startsWith("{")
    ? JSON.parse(trimmed)
    : JSON.parse(Buffer.from(trimmed, "base64").toString("utf8"));
  if (parsed && typeof parsed === "object" && !parsed.x402Version && rawV1 && !rawV2) {
    return { ...parsed, x402Version: 1 };
  }
  return parsed;
}

function normalizePaymentPayload(paymentPayload, requirements) {
  if (!paymentPayload || typeof paymentPayload !== "object") return paymentPayload;
  const version = Number(paymentPayload.x402Version || (paymentPayload.network === "base" ? 1 : 2));
  if (version === 1) return { ...paymentPayload, x402Version: 1 };
  if (paymentPayload.x402Version === 2 && paymentPayload.accepted?.amount) return paymentPayload;
  return {
    ...paymentPayload,
    x402Version: 2,
    accepted: {
      ...requirements,
      ...(paymentPayload.accepted || {}),
      amount: String(paymentPayload.accepted?.amount || requirements.amount),
    },
  };
}

export async function verifyAndSettleX402({
  paymentPayload,
  amountAtomic,
  resourceUrl,
  description,
  preVerifyFn = null,
}) {
  const v2Requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const normalizedPayload = normalizePaymentPayload(paymentPayload, v2Requirements);
  const version = Number(normalizedPayload?.x402Version || (normalizedPayload?.network === "base" ? 1 : 2));
  const requirements =
    version === 1
      ? {
          scheme: "exact",
          network: "base",
          maxAmountRequired: String(amountAtomic),
          resource: resourceUrl,
          description,
          mimeType: "application/json",
          payTo: PAY_TO_ADDRESS,
          maxTimeoutSeconds: 120,
          asset: BASE_USDC_ADDRESS,
          extra: { name: "USD Coin", version: "2" },
        }
      : v2Requirements;

  let verifyJson;
  try {
    const verifyRes = await fetch(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements: requirements,
      }),
    });
    verifyJson = await verifyRes.json();
    if (!verifyRes.ok || verifyJson?.isValid === false) {
      return {
        ok: false,
        status: 402,
        reason: verifyJson?.invalidReason || verifyJson?.error || "Payment verification failed",
      };
    }
  } catch (err) {
    return { ok: false, status: 502, reason: `Facilitator verification unreachable: ${err.message}` };
  }

  let preResult = null;
  if (typeof preVerifyFn === "function") {
    try {
      preResult = await preVerifyFn();
    } catch (err) {
      return { ok: false, status: 400, reason: `Request validation failed before settlement: ${err.message}` };
    }
  }

  let settleJson = null;
  try {
    const settleRes = await fetch(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        x402Version: version,
        paymentPayload: normalizedPayload,
        paymentRequirements: requirements,
      }),
    });
    settleJson = await settleRes.json();
    if (!settleRes.ok || settleJson?.success === false) {
      return { ok: false, status: 402, reason: settleJson?.errorReason || settleJson?.error || "Settlement failed" };
    }
  } catch (err) {
    return { ok: false, status: 502, reason: `Facilitator settlement unreachable: ${err.message}` };
  }

  return { ok: true, payer: verifyJson?.payer || settleJson?.payer || null, settlement: settleJson, preResult };
}
