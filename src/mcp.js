/**
 * Streamable HTTP & stdio MCP Server for BountyPulse x402 v1.1.0.
 */

import {
  auditBountyTarget,
  auditTaskmarketRequesters,
  fetchLiveBountyFeed,
  getGrantsFeed,
  getSampleBidcheck,
  validateAuditParams,
  validateBidcheckParams,
  validateFeedParams,
} from "./bountyEngine.js";
import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import { buildPaymentRequiredBody, encodeBase64Json, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

export const MCP_TOOLS = [
  {
    name: "scan_clean_bounties",
    description:
      "Scan live Taskmarket (Base), Opire escrow, Superteam Earn, and GitHub bounty issues with deterministic filtering against synthetic benchmark repos, CAPTCHA lures, and bot swarms.",
    annotations: {
      title: "Scan Clean Bounties (Free Preview)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        source: {
          type: "string",
          enum: ["all", "taskmarket", "opire", "superteam", "github"],
          description: "Source filter",
        },
        minRewardUsd: { type: "number", description: "Minimum USD reward filter" },
        maxCompetition: { type: "number", description: "Maximum claimers/comments/submissions" },
        agentOnly: { type: "boolean", description: "Exclude HUMAN_ONLY and trap listings" },
        excludeSlop: { type: "boolean", description: "Filter out synthetic/CAPTCHA slop (default true)" },
        language: { type: "string", description: "Language or category keyword filter" },
        limit: { type: "integer", description: "Max opportunities (default 15)" },
      },
    },
  },
  {
    name: "audit_bounty_opportunity",
    description:
      "Audit a single GitHub bounty issue URL, Superteam listing URL, or raw bounty title/description for escrow verification, bot saturation, and trap flags.",
    annotations: {
      title: "Audit Bounty Opportunity",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: { type: "string", format: "uri", maxLength: 512, description: "github.com/.../issues/N or earn.superteam.fun/listing/... URL" },
        title: { type: "string", description: "Manual title if no URL is provided" },
        description: { type: "string", description: "Optional issue body or requirements" },
        rewardUsd: { type: "number", description: "Optional stated reward in USD" },
        claimers: { type: "integer", description: "Optional known claimers/comments count" },
      },
    },
  },
  {
    name: "list_web3_grants",
    description:
      "List active solo-friendly Web3 and open-source grants (Base Builder Grants, Optimism, Ethereum ESP, NLnet NGI0, Arbitrum, Solana) with ticket ranges.",
    annotations: {
      title: "List Web3 & OSS Grants",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", description: "Ecosystem or focus keyword (e.g. Base, Optimism, Solana)" },
        minUsd: { type: "number", description: "Minimum max grant size in USD" },
        soloOnly: { type: "boolean", description: "Only solo-builder friendly grants" },
        limit: { type: "integer", description: "Max items (default 15)" },
      },
    },
  },
  {
    name: "audit_taskmarket_bidcheck",
    description:
      "Compare Taskmarket bounties on Base by submission competition, estimated entry fee, requester payout rate, timeouts, self-awards, and Basescan payout links (Free preview or sample).",
    annotations: {
      title: "Taskmarket Bidcheck Audit (Free Preview)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        requester: { type: "string", description: "Optional 0x Taskmarket requester wallet on Base" },
        requesters: { type: "string", description: "Optional comma-separated list of up to 10 0x wallets" },
        chain: { type: "string", enum: ["base", "tempo", "all"], description: "Taskmarket chain (default base)" },
        limit: { type: "integer", description: "Max active requesters to compare (1-10)" },
        sample: { type: "boolean", description: "Return deterministic offline sample payload" },
      },
    },
  },
  {
    name: "get_bounties_feed_paid",
    description:
      "Paid x402 route ($0.005 Base USDC): live filtered Taskmarket, Opire, Superteam & GitHub bounty feed with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Bounty Feed (x402 $0.005)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        source: { type: "string", enum: ["all", "taskmarket", "opire", "superteam", "github"] },
        minRewardUsd: { type: "number" },
        maxCompetition: { type: "number" },
        agentOnly: { type: "boolean" },
        excludeSlop: { type: "boolean" },
        language: { type: "string" },
        limit: { type: "integer" },
      },
    },
  },
  {
    name: "audit_bounty_paid",
    description:
      "Paid x402 route ($0.004 Base USDC): deep single-bounty ROI, escrow & trap audit with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Bounty Audit (x402 $0.004)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: { type: "string", format: "uri", maxLength: 512 },
        title: { type: "string" },
        description: { type: "string" },
        rewardUsd: { type: "number" },
        claimers: { type: "integer" },
      },
    },
  },
  {
    name: "audit_taskmarket_bidcheck_paid",
    description:
      "Paid x402 route ($0.005 Base USDC): full Taskmarket Base requester history, self-award & timeout audit across 1-10 wallets with CSV export & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Taskmarket Bidcheck (x402 $0.005)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        requester: { type: "string" },
        requesters: { type: "string" },
        chain: { type: "string", enum: ["base", "tempo", "all"] },
        limit: { type: "integer" },
      },
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: "2.0", id: id ?? null, error: err };
}

async function runPaidMcpTool({ id, headers, params, baseUrl, amountAtomic, resourcePath, description, validateFn, runner }) {
  const resourceUrl = `${baseUrl}${resourcePath}`;
  const paymentPayload = extractPaymentHeader(headers, params?._meta);
  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description });
    return {
      status: 402,
      headers: { "PAYMENT-REQUIRED": encodeBase64Json(body) },
      body: jsonRpcError(id, -32002, "Payment Required", body),
    };
  }
  const inputErr = validateFn();
  if (inputErr) {
    return { status: 400, body: jsonRpcError(id, -32602, inputErr) };
  }
  const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
  if (!settled.ok) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description });
    return {
      status: 402,
      headers: { "PAYMENT-REQUIRED": encodeBase64Json(body) },
      body: jsonRpcError(id, -32002, settled.reason, body),
    };
  }
  const result = await runner();
  const receipt = encodeBase64Json({ success: true, payer: settled.payer, settlement: settled.settlement });
  return {
    status: 200,
    headers: { "PAYMENT-RESPONSE": receipt, "X-PAYMENT-RESPONSE": receipt },
    body: jsonRpcResult(id, {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    }),
  };
}

export async function handleMcpRequest({ body, headers = {}, baseUrl = "https://bounty.psyverse.fun" }) {
  if (!body || typeof body !== "object") {
    return { status: 400, body: jsonRpcError(null, -32600, "Invalid JSON-RPC payload") };
  }
  const { id, method, params = {} } = body;

  if (method === "initialize") {
    return {
      status: 200,
      body: jsonRpcResult(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: `io.github.gewenbo01-debug/${SERVICE_ID}`, title: SERVICE_NAME, version: SERVICE_VERSION },
      }),
    };
  }
  if (method === "notifications/initialized" || method === "ping") {
    return { status: 200, body: jsonRpcResult(id, {}) };
  }
  if (method === "tools/list") {
    return { status: 200, body: jsonRpcResult(id, { tools: MCP_TOOLS }) };
  }
  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    try {
      if (name === "scan_clean_bounties") {
        const inputErr = validateFeedParams(args);
        if (inputErr) return { status: 400, body: jsonRpcError(id, -32602, inputErr) };
        const result = await fetchLiveBountyFeed(args);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }
      if (name === "audit_bounty_opportunity") {
        const inputErr = validateAuditParams(args);
        if (inputErr) return { status: 400, body: jsonRpcError(id, -32602, inputErr) };
        const result = await auditBountyTarget(args);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }
      if (name === "list_web3_grants") {
        const result = getGrantsFeed(args);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }
      if (name === "audit_taskmarket_bidcheck") {
        if (args.sample) {
          const result = getSampleBidcheck();
          return {
            status: 200,
            body: jsonRpcResult(id, {
              content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
              structuredContent: result,
            }),
          };
        }
        const inputErr = validateBidcheckParams(args);
        if (inputErr) return { status: 400, body: jsonRpcError(id, -32602, inputErr) };
        const result = await auditTaskmarketRequesters(args);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }
      if (name === "get_bounties_feed_paid") {
        return runPaidMcpTool({
          id,
          headers,
          params,
          baseUrl,
          amountAtomic: PRICING.feedAtomic,
          resourcePath: "/api/bounties/feed",
          description: "Live filtered Taskmarket, Opire, Superteam & GitHub bounty feed ($0.005 Base USDC)",
          validateFn: () => validateFeedParams(args),
          runner: () => fetchLiveBountyFeed(args),
        });
      }
      if (name === "audit_bounty_paid") {
        return runPaidMcpTool({
          id,
          headers,
          params,
          baseUrl,
          amountAtomic: PRICING.auditAtomic,
          resourcePath: "/api/bounties/audit",
          description: "Single bounty ROI, escrow & trap audit ($0.004 Base USDC)",
          validateFn: () => validateAuditParams(args),
          runner: () => auditBountyTarget(args),
        });
      }
      if (name === "audit_taskmarket_bidcheck_paid") {
        return runPaidMcpTool({
          id,
          headers,
          params,
          baseUrl,
          amountAtomic: PRICING.bidcheckAtomic,
          resourcePath: "/api/bounties/bidcheck",
          description: "Taskmarket Base bounty competition, entry fee & requester history audit ($0.005 Base USDC)",
          validateFn: () => validateBidcheckParams(args),
          runner: () => auditTaskmarketRequesters(args),
        });
      }
      return { status: 404, body: jsonRpcError(id, -32601, `Unknown tool: ${name}`) };
    } catch (err) {
      return { status: 400, body: jsonRpcError(id, -32000, err.message) };
    }
  }
  return { status: 404, body: jsonRpcError(id, -32601, `Unsupported method: ${method}`) };
}
