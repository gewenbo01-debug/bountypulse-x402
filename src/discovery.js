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
    service: `${SERVICE_NAME} — Escrow-Verified Bounty, Web3 Grant & Anti-Slop Saturation Radar`,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key live Opire, Superteam Earn, GitHub bounty & Web3/AI Grant radar with deterministic synthetic-repo, bot-saturation & CAPTCHA filtering via Base USDC (x402) or MCP.",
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
        "get_bounties_feed_paid",
        "audit_bounty_paid",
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
        url: `${baseUrl}/api/bounties/feed`,
        pricing: "$0.005 USDC (Base)",
        description: "Live filtered Opire, Superteam & GitHub bounty feed with anti-slop ROI grading",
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
        "Zero-API-key live Opire, Superteam Earn, GitHub bounty & Web3 Grant feed with deterministic synthetic-repo, CAPTCHA & bot-saturation grading via x402 Base USDC.",
      "x-guidance":
        "Use FREE /api/sample/feed, /api/sample/audit, /api/sample/grants for previews. Use PAID /api/bounties/feed ($0.005), /api/bounties/audit ($0.004), or /api/grants/feed ($0.003) via Base USDC x402.",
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
      "/api/bounties/feed": {
        get: {
          operationId: "getBountiesFeedX402",
          summary: "Live filtered Opire, Superteam & GitHub bounty feed with anti-slop ROI scores ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "source", in: "query", schema: { type: "string", enum: ["all", "opire", "superteam", "github"] } },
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
  return `# ${SERVICE_NAME}
> Zero-API-key escrow-verified bounty, Web3 grant & anti-slop saturation radar for AI coding agents and solo builders.

## Endpoints
- Health: ${baseUrl}/api/health
- Free Samples: ${baseUrl}/api/sample/feed | ${baseUrl}/api/sample/audit | ${baseUrl}/api/sample/grants
- Paid x402 Bounty Feed ($0.005 Base USDC): ${baseUrl}/api/bounties/feed?source=all&excludeSlop=true
- Paid x402 Bounty Audit ($0.004 Base USDC): ${baseUrl}/api/bounties/audit?url=https://github.com/radumarias/rencfs/issues/3
- Paid x402 Grants Feed ($0.003 Base USDC): ${baseUrl}/api/grants/feed?ecosystem=base
- Remote MCP (Streamable HTTP): ${baseUrl}/mcp
- Local stdio CLI: npx -y github:gewenbo01-debug/bountypulse-x402 --stdio
- $19 Autonomous Hunter Kit ZIP (5 chains + PayPal): ${baseUrl}/#checkout
- All-37-Kit Sovereign AI Bundle ($59): ${HUB_URL}
`;
}
