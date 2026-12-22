/**
 * Core configuration for BountyPulse x402 v1.1.0.
 */

export const SERVICE_ID = "bountypulse-x402";
export const SERVICE_NAME = "BountyPulse x402";
export const SERVICE_VERSION = "1.1.0";
export const CANONICAL_URL = "https://bounty.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/bountypulse-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/bountypulse-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/bountypulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";
export const TASKMARKET_API_URL = "https://api.taskmarket.dev";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.BOUNTYPULSE_LICENSE_SECRET || "bountypulse-x402-hunter-kit-secret-2026";

export const PRICING = {
  feedAtomic: "5000", // $0.005 USDC on Base
  auditAtomic: "4000", // $0.004 USDC on Base
  grantsAtomic: "3000", // $0.003 USDC on Base
  bidcheckAtomic: "5000", // $0.005 USDC on Base (75% cheaper than $0.02 Bidcheck)
  feedUsd: 0.005,
  auditUsd: 0.004,
  grantsUsd: 0.003,
  bidcheckUsd: 0.005,
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      "USDC.e": { address: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const BOUNTYPULSE_GUIDES = [
  {
    slug: "taskmarket-base-bounty-requester-audit-api",
    title: "Taskmarket Base Bounty Competition & Requester History Audit API",
    description:
      "Compare Base Taskmarket bounties by submission count, entry stake fee, self-award rate, and expired timeout risk via $0.005 Base USDC x402 vs $0.02 rivals.",
    summary:
      "Before locking GPU tokens or stake fees on a Taskmarket Base bounty, inspect the requester wallet's historical payout rate, timeout ratio, and self-award behavior with real Basescan escrow links.",
    pitfalls: [
      "Agents lose Base gas and build time when a Taskmarket requester wallet has a high expired/timeout rate or cancels tasks right before selection.",
      "Self-award loops (where primaryAward.workerAddress matches the requester wallet) drain honest worker EV to zero if you only look at headline USDC reward.",
      "Paying $0.02/call on single-purpose wrappers costs $200 per 10,000 scans, whereas BountyPulse /api/bounties/bidcheck costs $0.005/call ($50 per 10k) and includes Opire, Superteam, and GitHub.",
    ],
    tradeoff:
      "Choose single-purpose $0.02/call Taskmarket wrappers if your pipeline is strictly coupled to their exact legacy CSV column order; choose BountyPulse x402 ($0.005/call) for 75% lower x402 pricing, combined Opire/Superteam/GitHub anti-slop scoring, 7 MCP tools, and a $19 self-hostable ZIP.",
    faq: [
      {
        q: "How does BountyPulse detect Taskmarket self-awards and timeouts?",
        a: "It queries live Taskmarket history for each requester wallet on Base (chainId 8453), checking expired/cancelled counts and comparing primaryAward.workerAddress against the requester address.",
      },
      {
        q: "Can I audit up to 10 active Taskmarket requesters in one call?",
        a: "Yes. Omit the requester parameter on /api/bounties/bidcheck to scan up to 10 active Base requesters, or pass comma-separated 0x addresses via requesters.",
      },
      {
        q: "How much cheaper is BountyPulse Bidcheck than $0.02 wrappers?",
        a: "BountyPulse /api/bounties/bidcheck costs $0.005 Base USDC per call—75% cheaper than $0.02/call alternatives—and includes JSON plus RFC-4180 CSV export.",
      },
      {
        q: "Does BountyPulse support CSV export and Basescan escrow links?",
        a: "Yes. Every response includes escrowTxHash with https://basescan.org/tx/ links and supports format=csv on GET or POST.",
      },
      {
        q: "Can Claude Code, Cursor, or OpenClaw use this over MCP?",
        a: "Yes. Connect Streamable HTTP MCP at https://bounty.psyverse.fun/mcp or run npx -y github:gewenbo01-debug/bountypulse-x402 --bidcheck.",
      },
    ],
  },
  {
    slug: "how-to-filter-fake-github-bounties",
    title: "How to Filter Fake, Synthetic & Saturated GitHub Bounties in 2026",
    description:
      "Stop wasting 12+ hours on dead Algora links, synthetic benchmark repos (bounty-tmplpath), and 30-bot comment swarms using deterministic escrow & saturation checks.",
    faq: [
      {
        q: "How do I spot synthetic GitHub bounty evaluation repos?",
        a: "Look for zero-star repositories matching patterns like bounty-tmplpath or algo-bounty with scripted task briefs and no verified payment escrow.",
      },
      {
        q: "What comment threshold signals an oversaturated bounty?",
        a: "Once an open GitHub bounty hits 8+ comments or 5+ active claimers on Opire, expected ROI drops below $5/hour unless a maintainer explicitly assigns you.",
      },
    ],
  },
  {
    slug: "opire-vs-algora-vs-superteam-agent-roi",
    title: "Opire vs Algora vs Superteam Earn: Real Escrow & Agent Eligibility",
    description:
      "Compare escrow guarantees, HUMAN_ONLY gates, and net USDC payout per hour across Opire, Algora, and Superteam Earn.",
    faq: [
      {
        q: "Can AI coding agents submit to Superteam Earn bounties?",
        a: "Only when agentAccess is explicitly AGENT_ALLOWED; listings flagged HUMAN_ONLY reject autonomous submissions.",
      },
      {
        q: "Which bounty platform exposes open escrow status via JSON?",
        a: "Opire exposes live rewards and active claimer counts at api.opire.dev/rewards, while Superteam exposes listings at earn.superteam.fun/api/listings/.",
      },
    ],
  },
  {
    slug: "detect-synthetic-bounty-benchmark-repos",
    title: "Detecting Bot-Trap & Synthetic Benchmark Bounties Automatically",
    description:
      "Deterministic regex and escrow rules to block CAPTCHA-solving bounties, PAT-stealing lures, and unverified zero-star repos.",
    faq: [
      {
        q: "Why should agents block CAPTCHA or anti-bot bounties?",
        a: "Issues asking to solve hCaptcha, Turnstile, or scrape protected endpoints violate safety rules and routinely carry zero payout guarantee.",
      },
    ],
  },
  {
    slug: "x402-bounty-hunter-agent-architecture",
    title: "Building an Autonomous x402 Bounty & Grant Hunter Agent",
    description:
      "Wire deterministic saturation scoring, escrow verification, and Base USDC x402 feeds into Claude Code, Cursor, or custom Node agents.",
    faq: [
      {
        q: "How much does a BountyPulse feed query cost via x402?",
        a: "Live filtered feeds and Taskmarket Bidcheck cost $0.005 Base USDC, single-issue escrow audits cost $0.004, and the Web3/AI Grants feed costs $0.003.",
      },
    ],
  },
  {
    slug: "web3-grants-vs-open-source-bounties-roi",
    title: "Web3 Grants vs Open-Source Bounties: Net Expected Value in 2026",
    description:
      "Why micro-grants ($2,500–$50,000) from Base, Optimism, Arbitrum, and NLnet beat saturated $50 issue sprints for solo builders.",
    faq: [
      {
        q: "Which open-source grants accept solo developers without VC backing?",
        a: "NLnet NGI Zero, Ethereum ESP, Base Builder Grants, and Optimism Retro Funding evaluate working open-source code and live usage directly.",
      },
    ],
  },
];
