/**
 * Discovery descriptors for BountyPulse x402: /.well-known/x402.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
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
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Taskmarket Bidcheck, Escrow-Verified Bounty, Grant & Anti-Slop Radar`,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key live Taskmarket (Base), Opire, Superteam Earn, GitHub bounty & Web3/AI Grant radar with requester history, self-award & anti-slop filtering via Base USDC (x402) or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "scan_clean_bounties",
        "audit_bounty_opportunity",
        "list_web3_grants",
        "audit_taskmarket_bidcheck",
        "get_bounties_feed_paid",
        "audit_bounty_paid",
        "audit_taskmarket_bidcheck_paid",
      ],
    },
    resources: [
      {
        method: "GET",
        url: `${baseUrl}/api/sample/feed`,
        pricing: "FREE",
        description: "Deterministic anti-slop bounty feed sample",
      },
      {
        method: "GET",
        url: `${baseUrl}/api/sample/audit`,
        pricing: "FREE",
        description: "Deterministic CAPTCHA/saturation bounty audit sample",
      },
      {
        method: "GET",
        url: `${baseUrl}/api/sample/grants`,
        pricing: "FREE",
        description: "Deterministic solo-friendly Web3 & AI grants feed",
      },
      {
        method: "GET",
        url: `${baseUrl}/api/sample/bidcheck`,
        pricing: "FREE",
        description: "Deterministic Taskmarket Base requester & competition audit sample",
      },
      {
        method: "GET",
        url: `${baseUrl}/api/bounties/bidcheck`,
        pricing: "$0.005 USDC (Base)",
        description: "Compare Taskmarket Base bounties, entry fees, requester payout history & self-award risk (JSON/CSV)",
        accepts: buildAccept(
          PRICING.bidcheckAtomic,
          "Taskmarket Base bounty competition, entry fee & requester history audit ($0.005 Base USDC)",
          `${baseUrl}/api/bounties/bidcheck`
        ),
      },
      {
        method: "GET",
        url: `${baseUrl}/api/bounties/feed`,
        pricing: "$0.005 USDC (Base)",
        description: "Live filtered Taskmarket, Opire, Superteam & GitHub bounty feed with anti-slop ROI grading",
        accepts: buildAccept(
          PRICING.feedAtomic,
          "Live escrow-verified & anti-slop filtered bounty feed ($0.005 Base USDC)",
          `${baseUrl}/api/bounties/feed`
        ),
      },
      {
        method: "GET",
        url: `${baseUrl}/api/bounties/audit`,
        pricing: "$0.004 USDC (Base)",
        description: "Deep single-bounty ROI, bot-saturation, escrow & trap audit",
        accepts: buildAccept(
          PRICING.auditAtomic,
          "Single bounty issue/listing escrow, bot saturation & trap audit ($0.004 Base USDC)",
          `${baseUrl}/api/bounties/audit`
        ),
      },
      {
        method: "GET",
        url: `${baseUrl}/api/grants/feed`,
        pricing: "$0.003 USDC (Base)",
        description: "Open Base, Optimism, Arbitrum, Ethereum ESP, Solana & NLnet grants feed",
        accepts: buildAccept(
          PRICING.grantsAtomic,
          "Curated open Web3 & open-source grants feed with ticket sizes & eligibility ($0.003 Base USDC)",
          `${baseUrl}/api/grants/feed`
        ),
      },
    ],
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key live Taskmarket Base Bidcheck, Opire, Superteam Earn, GitHub bounty & Web3 Grant feed with requester track-record, self-award & anti-slop grading via x402 Base USDC.",
      "x-guidance":
        "Use FREE /api/sample/feed, /api/sample/audit, /api/sample/grants, /api/sample/bidcheck for previews. Use PAID /api/bounties/bidcheck ($0.005), /api/bounties/feed ($0.005), /api/bounties/audit ($0.004), or /api/grants/feed ($0.003) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment configuration",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/feed": {
        get: {
          operationId: "sampleBountyFeed",
          summary: "Free deterministic bounty feed sample",
          security: [],
          responses: { "200": { description: "Sample bounty feed JSON" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "sampleBountyAudit",
          summary: "Free deterministic bounty audit sample",
          security: [],
          responses: { "200": { description: "Sample bounty audit JSON" } },
        },
      },
      "/api/sample/grants": {
        get: {
          operationId: "sampleGrantsFeed",
          summary: "Free deterministic Web3 & open-source grants feed",
          security: [],
          responses: { "200": { description: "Sample grants JSON" } },
        },
      },
      "/api/sample/bidcheck": {
        get: {
          operationId: "sampleTaskmarketBidcheck",
          summary: "Free deterministic Taskmarket Base requester & competition audit sample",
          security: [],
          responses: { "200": { description: "Sample Taskmarket Bidcheck JSON & CSV" } },
        },
      },
      "/api/bounties/bidcheck": {
        get: {
          operationId: "auditTaskmarketBidcheckX402",
          summary:
            "Compare Taskmarket Base bounties by competition, entry fee & requester history (1 or up to 10 wallets, JSON/CSV, $0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "requester", in: "query", schema: { type: "string", pattern: "^0x[0-9a-fA-F]{40}$" } },
            { name: "requesters", in: "query", schema: { type: "string" } },
            { name: "chain", in: "query", schema: { type: "string", enum: ["base", "tempo", "all"], default: "base" } },
            { name: "format", in: "query", schema: { type: "string", enum: ["json", "csv"], default: "json" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
          ],
          responses: {
            "200": { description: "Taskmarket Bidcheck JSON or CSV report with SHA-256 auditReceipt" },
            "402": { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
        post: {
          operationId: "auditTaskmarketBidcheckPostX402",
          summary:
            "Compare Taskmarket Base bounties by competition, entry fee & requester history via POST ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    requester: { type: "string" },
                    requesters: { type: "string" },
                    chain: { type: "string", enum: ["base", "tempo", "all"] },
                    format: { type: "string", enum: ["json", "csv"] },
                    limit: { type: "integer" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Taskmarket Bidcheck JSON or CSV report with SHA-256 auditReceipt" },
            "402": { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
      },
      "/api/bounties/feed": {
        get: {
          operationId: "getBountiesFeedX402",
          summary: "Live filtered Taskmarket, Opire, Superteam & GitHub bounty feed with anti-slop ROI scores ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "source", in: "query", schema: { type: "string", enum: ["all", "taskmarket", "opire", "superteam", "github"] } },
            { name: "minRewardUsd", in: "query", schema: { type: "number" } },
            { name: "maxCompetition", in: "query", schema: { type: "number" } },
            { name: "agentOnly", in: "query", schema: { type: "boolean" } },
            { name: "excludeSlop", in: "query", schema: { type: "boolean", default: true } },
            { name: "language", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          ],
          responses: {
            "200": { description: "Filtered bounty feed with SHA-256 auditReceipt" },
            "402": { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
      },
      "/api/bounties/audit": {
        get: {
          operationId: "auditBountyX402",
          summary: "Audit a single GitHub bounty issue or Superteam listing for escrow, saturation & trap risk ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", schema: { type: "string" } },
            { name: "title", in: "query", schema: { type: "string" } },
            { name: "rewardUsd", in: "query", schema: { type: "number" } },
            { name: "claimers", in: "query", schema: { type: "integer" } },
          ],
          responses: {
            "200": { description: "Bounty audit report with SHA-256 auditReceipt" },
            "402": { description: "x402 Payment Required ($0.004 Base USDC)" },
          },
        },
      },
      "/api/grants/feed": {
        get: {
          operationId: "getGrantsFeedX402",
          summary: "Fetch active Base, Optimism, Arbitrum, Ethereum ESP, Solana & NLnet grants ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            { name: "ecosystem", in: "query", schema: { type: "string" } },
            { name: "minUsd", in: "query", schema: { type: "number" } },
            { name: "soloOnly", in: "query", schema: { type: "boolean" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 15 } },
          ],
          responses: {
            "200": { description: "Open grants feed with SHA-256 auditReceipt" },
            "402": { description: "x402 Payment Required ($0.003 Base USDC)" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME} v${SERVICE_VERSION}
> Zero-API-key Taskmarket Base Bidcheck, escrow-verified bounty, Web3 grant & anti-slop saturation radar for AI coding agents and solo builders.

## Endpoints
- Health: ${baseUrl}/api/health
- Free Samples: ${baseUrl}/api/sample/feed | ${baseUrl}/api/sample/audit | ${baseUrl}/api/sample/grants | ${baseUrl}/api/sample/bidcheck
- Paid x402 Taskmarket Bidcheck ($0.005 Base USDC, JSON/CSV): ${baseUrl}/api/bounties/bidcheck
- Paid x402 Bounty Feed ($0.005 Base USDC): ${baseUrl}/api/bounties/feed?source=all&excludeSlop=true
- Paid x402 Bounty Audit ($0.004 Base USDC): ${baseUrl}/api/bounties/audit?url=https://github.com/radumarias/rencfs/issues/3
- Paid x402 Grants Feed ($0.003 Base USDC): ${baseUrl}/api/grants/feed?ecosystem=base
- Remote MCP (Streamable HTTP, 7 annotated tools): ${baseUrl}/mcp
- Local stdio CLI: npx -y github:gewenbo01-debug/bountypulse-x402 --stdio
- $19 Autonomous Hunter Kit ZIP (5 chains + PayPal): ${baseUrl}/#checkout
- Sovereign AI Bundle ($59): ${HUB_URL}
`;
}
