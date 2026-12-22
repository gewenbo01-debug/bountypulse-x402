/**
 * BountyPulse x402 Engine:
 * Live multi-source aggregator (Opire Escrow + Superteam Earn + GitHub Issues + Web3/AI Grants)
 * with deterministic Anti-Slop, Synthetic-Benchmark, Bot-Saturation & CAPTCHA filtering.
 */

import crypto from "node:crypto";
import { TASKMARKET_API_URL } from "./config.js";

const CACHE = new Map();
const CACHE_TTL_MS = 120_000;
const TIMEOUT_MS = 4_800;

const SYNTHETIC_REPO_RE = /(bounty-tmpl|bounty-path|algo-bounty|eval-bounty|test-sammarbeid)/i;
const CAPTCHA_TRAP_RE = /(hcaptcha|recaptcha|turnstile|anti-bot|bypass.*captcha|solve.*captcha|udiowrapper)/i;
const NON_ESCROW_CHAT_RE = /(not doing bounties|no bounty|question:|status \d+|playtest|feedback:)/i;
const STABLECOINS = new Set(["USDC", "USDT", "USD", "DAI", "OUSD"]);
const EVM_ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

export const CURATED_GRANTS = [
  {
    id: "grant-base-builder",
    program: "Base Builder Grants",
    ecosystem: "Base",
    url: "https://paragraph.xyz/@grants.base.eth/calling-based-builders",
    minUsd: 2500,
    maxUsd: 25000,
    token: "ETH / USDC",
    agentRelevant: true,
    soloFriendly: true,
    focus: ["onchain-apps", "x402", "ai-agents", "consumer-crypto"],
    requirements: "Working live product on Base mainnet with verifiable on-chain transactions.",
    status: "open",
  },
  {
    id: "grant-optimism-season",
    program: "Optimism Collective Grants & Retro Funding",
    ecosystem: "Optimism",
    url: "https://app.opgrants.io/",
    minUsd: 5000,
    maxUsd: 100000,
    token: "OP",
    agentRelevant: true,
    soloFriendly: true,
    focus: ["dev-tooling", "infra", "open-source", "superchain"],
    requirements: "MIT/Apache open-source public goods or Superchain developer tooling.",
    status: "open",
  },
  {
    id: "grant-ethereum-esp",
    program: "Ethereum Foundation Ecosystem Support Program",
    ecosystem: "Ethereum",
    url: "https://esp.ethereum.foundation/",
    minUsd: 5000,
    maxUsd: 75000,
    token: "USD / ETH",
    agentRelevant: true,
    soloFriendly: true,
    focus: ["security", "zk", "client-diversity", "dev-tooling", "research"],
    requirements: "Open-source public good advancing Ethereum core, security, or developer tools.",
    status: "open",
  },
  {
    id: "grant-nlnet-ngi0",
    program: "NLnet NGI0 Commons Fund",
    ecosystem: "Open Source / Privacy",
    url: "https://nlnet.nl/commonsfund/",
    minUsd: 5000,
    maxUsd: 55000,
    token: "EUR",
    agentRelevant: false,
    soloFriendly: true,
    focus: ["open-source", "privacy", "p2p", "security", "standards"],
    requirements: "Free/open-source software strengthening open internet & privacy.",
    status: "rolling_bi_monthly",
  },
  {
    id: "grant-arbitrum-stip",
    program: "Arbitrum D.A.O. Grant Program",
    ecosystem: "Arbitrum",
    url: "https://arbitrum.questbook.app/",
    minUsd: 5000,
    maxUsd: 50000,
    token: "ARB",
    agentRelevant: true,
    soloFriendly: true,
    focus: ["defi", "dev-tooling", "gaming", "new-protocols"],
    requirements: "Milestone-based proposal deployed on Arbitrum One / Stylus.",
    status: "open",
  },
  {
    id: "grant-solana-instagrants",
    program: "Superteam Micro-Grants & Solana Foundation",
    ecosystem: "Solana",
    url: "https://earn.superteam.fun/grants/",
    minUsd: 1000,
    maxUsd: 10000,
    token: "USDC",
    agentRelevant: true,
    soloFriendly: true,
    focus: ["payments", "blinks", "ai-agents", "mobile"],
    requirements: "Fast-turnaround solo/small-team prototype shipped on Solana.",
    status: "open",
  },
];

function getCached(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function setCached(key, value) {
  CACHE.set(key, { ts: Date.now(), value });
  return value;
}

async function fetchJsonTimed(url, fetcher = fetch, headers = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetcher(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": "BountyPulse-x402/1.0 (+https://bounty.psyverse.fun)",
        Accept: "application/json",
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function computeAuditReceipt(payload) {
  const canonical = JSON.stringify(payload);
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function gradeOpportunity(raw) {
  const title = String(raw.title || "");
  const url = String(raw.url || "");
  const repo = String(raw.repo || "");
  const source = String(raw.source || "github");
  const body = String(raw.body || "");
  const textBlob = `${title} ${repo} ${url} ${body}`;

  const claimers = Math.max(0, Number(raw.claimers || 0));
  const trying = Math.max(0, Number(raw.trying || 0));
  const comments = Math.max(0, Number(raw.comments || 0));
  const submissions = Math.max(0, Number(raw.submissions || 0));
  const competitionCount = Math.max(claimers, trying, comments, submissions);

  const rewardUsd =
    raw.rewardUsd !== null && raw.rewardUsd !== undefined && Number.isFinite(Number(raw.rewardUsd))
      ? Number(raw.rewardUsd)
      : null;
  const token = String(raw.token || (rewardUsd ? "USD" : "UNKNOWN")).toUpperCase();
  const agentAccess = raw.agentAccess || (source === "superteam" ? "HUMAN_ONLY" : "OPEN");

  const flags = [];
  let score = 82;

  if (SYNTHETIC_REPO_RE.test(textBlob)) {
    flags.push("SYNTHETIC_BENCHMARK_REPO");
    score -= 70;
  }
  if (CAPTCHA_TRAP_RE.test(textBlob)) {
    flags.push("CAPTCHA_OR_ANTIBOT_TOS_TRAP");
    score -= 80;
  }
  if (NON_ESCROW_CHAT_RE.test(title)) {
    flags.push("NON_BOUNTY_DISCUSSION_OR_REJECTED");
    score -= 45;
  }
  if (agentAccess === "HUMAN_ONLY") {
    flags.push("HUMAN_ONLY_GATE");
    score -= 30;
  }
  if (competitionCount >= 15 || claimers >= 5) {
    flags.push("HIGH_BOT_SATURATION");
    score -= 35;
  } else if (competitionCount >= 5) {
    flags.push("MODERATE_COMPETITION");
    score -= 15;
  } else if (competitionCount === 0) {
    score += 10;
  }

  if (raw.escrowVerified) {
    score += 12;
  } else if (rewardUsd === null) {
    flags.push("UNVERIFIED_PAYOUT_AMOUNT");
    score -= 22;
  }

  if (token && !STABLECOINS.has(token) && token !== "ETH" && token !== "SOL" && token !== "UNKNOWN") {
    flags.push(`VOLATILE_OR_CUSTOM_TOKEN:${token}`);
    score -= 12;
  }

  if (raw.repoStars !== undefined && raw.repoStars !== null && Number(raw.repoStars) === 0 && source === "github") {
    flags.push("ZERO_STAR_REPO");
    score -= 10;
  }

  const roiScore = Math.max(0, Math.min(100, Math.round(score)));
  const slop =
    flags.includes("SYNTHETIC_BENCHMARK_REPO") ||
    flags.includes("CAPTCHA_OR_ANTIBOT_TOS_TRAP") ||
    flags.includes("NON_BOUNTY_DISCUSSION_OR_REJECTED") ||
    roiScore < 35;

  const grade =
    roiScore >= 85 ? "A" : roiScore >= 70 ? "B" : roiScore >= 55 ? "C" : roiScore >= 35 ? "D" : "F";
  const agentExecutable =
    !slop && agentAccess !== "HUMAN_ONLY" && !flags.includes("CAPTCHA_OR_ANTIBOT_TOS_TRAP");
  const netExpectedUsd =
    rewardUsd !== null ? Number((rewardUsd / (1 + competitionCount)).toFixed(2)) : null;

  return {
    id: raw.id || crypto.createHash("sha1").update(url || title).digest("hex").slice(0, 12),
    source,
    title,
    url,
    repo: repo || undefined,
    rewardUsd,
    token,
    escrowVerified: Boolean(raw.escrowVerified),
    agentAccess,
    agentExecutable,
    competitionCount,
    claimers,
    trying,
    comments,
    submissions,
    languages: Array.isArray(raw.languages) ? raw.languages : [],
    deadline: raw.deadline || null,
    netExpectedUsd,
    roiScore,
    grade,
    slop,
    flags,
  };
}

export function normalizeOpireItem(item) {
  const url = String(item?.url || "");
  const repoMatch = url.match(/github\.com\/([^/]+\/[^/]+)\/issues/i);
  const amount = Number(item?.amount);
  return gradeOpportunity({
    id: `opire-${item?.id || ""}`,
    source: "opire",
    title: item?.title || "Opire Bounty",
    url,
    repo: repoMatch ? repoMatch[1] : "",
    rewardUsd: Number.isFinite(amount) && amount > 0 ? amount : null,
    token: "USD",
    escrowVerified: true,
    agentAccess: "OPEN",
    claimers: Number(item?.claimersCount || item?.claimers || 0),
    trying: Number(item?.tryingCount || item?.trying || 0),
    languages: Array.isArray(item?.languages) ? item.languages : [],
  });
}

export function normalizeSuperteamItem(item) {
  const slug = String(item?.slug || "");
  const amount = Number(item?.rewardAmount);
  return gradeOpportunity({
    id: `superteam-${item?.id || slug}`,
    source: "superteam",
    title: item?.title || "Superteam Listing",
    url: slug ? `https://earn.superteam.fun/listing/${slug}` : "https://earn.superteam.fun/",
    rewardUsd: Number.isFinite(amount) && amount > 0 ? amount : null,
    token: String(item?.token || "USDC"),
    escrowVerified: true,
    agentAccess: item?.agentAccess || "HUMAN_ONLY",
    submissions: Number(item?._count?.submissions || item?.submissions || 0),
    deadline: item?.deadline ? String(item.deadline).slice(0, 10) : null,
    languages: item?.type ? [String(item.type)] : [],
  });
}

export function normalizeGithubIssue(item) {
  const url = String(item?.html_url || "");
  const repoMatch = url.match(/github\.com\/([^/]+\/[^/]+)\/issues/i);
  const title = String(item?.title || "");
  const body = String(item?.body || "").slice(0, 600);
  const usdMatch = `${title} ${body}`.match(/\$\s?(\d[\d,]*(?:\.\d+)?)|\b(\d[\d,]*)\s*(?:USDC|USDT|USD)\b/i);
  const rawNum = usdMatch ? Number((usdMatch[1] || usdMatch[2]).replace(/,/g, "")) : null;
  const labels = Array.isArray(item?.labels) ? item.labels.map((l) => l?.name).filter(Boolean) : [];
  const hasEscrowLabel = labels.some((l) => /algora|opire|bounty|funded/i.test(l));

  return gradeOpportunity({
    id: `gh-${item?.id || item?.number || ""}`,
    source: "github",
    title,
    url,
    repo: repoMatch ? repoMatch[1] : "",
    body,
    rewardUsd: Number.isFinite(rawNum) && rawNum > 0 && rawNum <= 250000 ? rawNum : null,
    token: rawNum ? "USD" : "UNKNOWN",
    escrowVerified: hasEscrowLabel && Boolean(rawNum),
    agentAccess: "OPEN",
    comments: Number(item?.comments || 0),
    languages: labels.slice(0, 4),
  });
}

export function parseGithubIssueUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl || "").trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase();
  if (host === "github.com" || host === "www.github.com") {
    const m = u.pathname.match(/^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/issues\/(\d+)/);
    if (!m) return null;
    return { provider: "github", owner: m[1], repo: m[2], issueNumber: Number(m[3]) };
  }
  if (host === "earn.superteam.fun") {
    const m = u.pathname.match(/^\/listing\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return { provider: "superteam", slug: m[1] };
  }
  return { provider: "unsupported_host", host };
}

export function validateFeedParams(query = {}) {
  if (query.minRewardUsd !== undefined && query.minRewardUsd !== "") {
    const n = Number(query.minRewardUsd);
    if (!Number.isFinite(n) || n < 0) return "minRewardUsd must be a non-negative number";
  }
  if (query.maxCompetition !== undefined && query.maxCompetition !== "") {
    const n = Number(query.maxCompetition);
    if (!Number.isFinite(n) || n < 0) return "maxCompetition must be a non-negative number";
  }
  return null;
}

export function validateAuditParams(query = {}) {
  const url = String(query.url || "").trim();
  const title = String(query.title || "").trim();
  if (!url && !title) return "Provide url (github.com/.../issues/N or earn.superteam.fun/listing/...) or title.";
  if (url) {
    const parsed = parseGithubIssueUrl(url);
    if (!parsed) return "Invalid url format.";
    if (parsed.provider === "unsupported_host") {
      return `Unsupported host '${parsed.host}'. Allowed hosts: github.com issue URLs or earn.superteam.fun listing URLs.`;
    }
  }
  return null;
}

function getFallbackSeed() {
  return [
    gradeOpportunity({
      id: "seed-opire-1",
      source: "opire",
      title: "research implementation for Windows",
      url: "https://github.com/radumarias/rencfs/issues/3",
      repo: "radumarias/rencfs",
      rewardUsd: null,
      token: "USD",
      escrowVerified: true,
      claimers: 0,
      trying: 0,
      languages: ["Rust"],
    }),
    gradeOpportunity({
      id: "seed-superteam-1",
      source: "superteam",
      title: "Build an Autonomous Capital Agent on Solana & Compete for $500 in Rewards",
      url: "https://earn.superteam.fun/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards",
      rewardUsd: 500,
      token: "USDC",
      escrowVerified: true,
      agentAccess: "HUMAN_ONLY",
      submissions: 39,
      deadline: "2026-12-24",
    }),
    gradeOpportunity({
      id: "seed-gh-slop",
      source: "github",
      title: "500 Server Error - Auto Solve hcapcha",
      url: "https://github.com/flowese/UdioWrapper/issues/7",
      repo: "flowese/UdioWrapper",
      rewardUsd: null,
      escrowVerified: true,
      claimers: 38,
      trying: 60,
      languages: ["Python"],
    }),
  ];
}

export async function fetchLiveBountyFeed(options = {}, fetcher = fetch) {
  const {
    source = "all",
    minRewardUsd = 0,
    maxCompetition = 1000,
    agentOnly = false,
    excludeSlop = true,
    language = "",
    limit = 20,
  } = options;

  const cacheKey = "live_bounties_raw";
  let rawFeed = getCached(cacheKey);

  if (!rawFeed) {
    const errors = [];
    const results = [];

    const wantOpire = source === "all" || source === "opire";
    const wantSuperteam = source === "all" || source === "superteam";
    const wantGithub = source === "all" || source === "github";
    const wantTaskmarket = source === "all" || source === "taskmarket";

    const tasks = [];
    if (wantTaskmarket) {
      tasks.push(
        fetchTaskmarketTasks({ chainId: 8453, status: "open", limit: 25 }, fetcher)
          .then((tm) => {
            for (const t of tm.tasks || []) results.push(normalizeTaskmarketTask(t));
          })
          .catch((e) => errors.push(`taskmarket:${e.message}`))
      );
    }
    if (wantOpire) {
      tasks.push(
        fetchJsonTimed("https://api.opire.dev/rewards", fetcher)
          .then((data) => {
            if (Array.isArray(data)) {
              for (const it of data.slice(0, 25)) results.push(normalizeOpireItem(it));
            }
          })
          .catch((e) => errors.push(`opire:${e.message}`))
      );
    }
    if (wantSuperteam) {
      tasks.push(
        fetchJsonTimed("https://earn.superteam.fun/api/listings/?take=25", fetcher)
          .then((data) => {
            if (Array.isArray(data)) {
              for (const it of data.slice(0, 25)) results.push(normalizeSuperteamItem(it));
            }
          })
          .catch((e) => errors.push(`superteam:${e.message}`))
      );
    }
    if (wantGithub) {
      tasks.push(
        fetchJsonTimed(
          "https://api.github.com/search/issues?q=is%3Aopen+is%3Aissue+label%3Abounty&sort=created&order=desc&per_page=15",
          fetcher
        )
          .then((data) => {
            const items = Array.isArray(data?.items) ? data.items : [];
            for (const it of items) results.push(normalizeGithubIssue(it));
          })
          .catch((e) => errors.push(`github:${e.message}`))
      );
    }

    await Promise.all(tasks);
    rawFeed = {
      items: results.length > 0 ? results : getFallbackSeed(),
      usedFallback: results.length === 0,
      upstreamErrors: errors,
    };
    if (results.length > 0) {
      setCached(cacheKey, rawFeed);
    }
  }

  const langLower = String(language || "").trim().toLowerCase();
  const minUsdNum = Number(minRewardUsd || 0);
  const maxCompNum = Number(maxCompetition ?? 1000);

  let filtered = rawFeed.items.filter((item) => {
    if (source !== "all" && item.source !== source) return false;
    if (excludeSlop && item.slop) return false;
    if (agentOnly && !item.agentExecutable) return false;
    if (minUsdNum > 0 && (item.rewardUsd === null || item.rewardUsd < minUsdNum)) return false;
    if (item.competitionCount > maxCompNum) return false;
    if (langLower) {
      const hay = `${item.languages.join(" ")} ${item.title}`.toLowerCase();
      if (!hay.includes(langLower)) return false;
    }
    return true;
  });

  filtered = filtered
    .sort((a, b) => b.roiScore - a.roiScore || (b.netExpectedUsd || 0) - (a.netExpectedUsd || 0))
    .slice(0, Math.min(50, Math.max(1, Number(limit || 20))));

  const slopBlockedCount = rawFeed.items.filter((i) => i.slop).length;
  const payload = {
    service: "bountypulse-x402",
    scannedTotal: rawFeed.items.length,
    slopBlockedCount,
    matchedCount: filtered.length,
    usedFallback: rawFeed.usedFallback,
    upstreamErrors: rawFeed.upstreamErrors,
    filters: { source, minRewardUsd: minUsdNum, maxCompetition: maxCompNum, agentOnly, excludeSlop, language },
    opportunities: filtered,
  };
  return {
    ...payload,
    auditReceipt: computeAuditReceipt(payload),
  };
}

export async function auditBountyTarget({ url = "", title = "", description = "", claimers = 0, rewardUsd = null }, fetcher = fetch) {
  const cleanUrl = String(url || "").trim();
  let evaluated;

  if (cleanUrl) {
    const parsed = parseGithubIssueUrl(cleanUrl);
    if (!parsed) throw new Error("Invalid URL format");
    if (parsed.provider === "unsupported_host") {
      throw new Error(`Unsupported host '${parsed.host}'. Only github.com issues and earn.superteam.fun listings are allowed.`);
    }
    if (parsed.provider === "github") {
      const apiUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/issues/${parsed.issueNumber}`;
      const repoApiUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
      let issueData = null;
      let repoData = null;
      try {
        [issueData, repoData] = await Promise.all([
          fetchJsonTimed(apiUrl, fetcher),
          fetchJsonTimed(repoApiUrl, fetcher).catch(() => null),
        ]);
      } catch (err) {
        evaluated = gradeOpportunity({
          source: "github",
          title: title || `${parsed.owner}/${parsed.repo}#${parsed.issueNumber}`,
          url: cleanUrl,
          repo: `${parsed.owner}/${parsed.repo}`,
          body: description,
          rewardUsd,
          claimers,
          escrowVerified: false,
        });
        evaluated.fetchNote = `Live GitHub API fallback (${err.message})`;
      }
      if (issueData) {
        const base = normalizeGithubIssue(issueData);
        evaluated = gradeOpportunity({
          ...base,
          repoStars: repoData?.stargazers_count ?? null,
          repoArchived: Boolean(repoData?.archived),
        });
        evaluated.issueState = issueData.state || "open";
        evaluated.repoStars = repoData?.stargazers_count ?? null;
      }
    } else if (parsed.provider === "superteam") {
      const list = await fetchJsonTimed("https://earn.superteam.fun/api/listings/?take=40", fetcher).catch(() => []);
      const hit = Array.isArray(list) ? list.find((x) => x.slug === parsed.slug) : null;
      evaluated = hit
        ? normalizeSuperteamItem(hit)
        : gradeOpportunity({
            source: "superteam",
            title: title || parsed.slug,
            url: cleanUrl,
            rewardUsd,
            agentAccess: "HUMAN_ONLY",
            escrowVerified: true,
          });
    }
  } else {
    evaluated = gradeOpportunity({
      source: "manual",
      title,
      body: description,
      rewardUsd,
      claimers,
      escrowVerified: Boolean(rewardUsd),
    });
  }

  const recommendation = evaluated.slop
    ? "SKIP: Synthetic benchmark, CAPTCHA/ToS trap, or dead discussion detected."
    : !evaluated.agentExecutable
      ? "MANUAL_ONLY: Valid payout signal, but gated by HUMAN_ONLY or non-autonomous check."
      : evaluated.roiScore >= 70
        ? "PURSUE: High-signal opportunity with manageable competition."
        : "CAUTION: Verify maintainer responsiveness before writing full PR.";

  const out = {
    service: "bountypulse-x402",
    recommendation,
    opportunity: evaluated,
  };
  return {
    ...out,
    auditReceipt: computeAuditReceipt(out),
  };
}

export function getGrantsFeed({ ecosystem = "", minUsd = 0, soloOnly = false, limit = 15 } = {}) {
  const eco = String(ecosystem || "").trim().toLowerCase();
  const minAmt = Number(minUsd || 0);
  const items = CURATED_GRANTS.filter((g) => {
    if (eco && !g.ecosystem.toLowerCase().includes(eco) && !g.focus.some((f) => f.includes(eco))) return false;
    if (minAmt > 0 && g.maxUsd < minAmt) return false;
    if (soloOnly && !g.soloFriendly) return false;
    return true;
  }).slice(0, Math.min(25, Math.max(1, Number(limit || 15))));

  const out = {
    service: "bountypulse-x402",
    totalGrants: items.length,
    grants: items,
  };
  return { ...out, auditReceipt: computeAuditReceipt(out) };
}

export function getSampleFeed() {
  const items = getFallbackSeed();
  const out = {
    service: "bountypulse-x402",
    mode: "deterministic_sample",
    scannedTotal: items.length,
    slopBlockedCount: items.filter((i) => i.slop).length,
    opportunities: items,
  };
  return { ...out, auditReceipt: computeAuditReceipt(out) };
}

export function getSampleAudit() {
  const sample = gradeOpportunity({
    id: "sample-trap-1",
    source: "github",
    title: "500 Server Error - Auto Solve hcapcha",
    url: "https://github.com/flowese/UdioWrapper/issues/7",
    repo: "flowese/UdioWrapper",
    rewardUsd: null,
    escrowVerified: true,
    claimers: 38,
    trying: 60,
    languages: ["Python"],
  });
  return {
    service: "bountypulse-x402",
    mode: "deterministic_sample",
    recommendation: "SKIP: Synthetic benchmark, CAPTCHA/ToS trap, or dead discussion detected.",
    opportunity: sample,
    auditReceipt: computeAuditReceipt(sample),
  };
}

export function getSampleGrants() {
  return getGrantsFeed({ limit: 4 });
}

function toUsd6(atomic) {
  const n = Number(atomic || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Number((n / 1e6).toFixed(4));
}

function chainMetaForId(chainId) {
  if (Number(chainId) === 8453) {
    return { chain: "base", chainId: 8453, token: "USDC", txBase: "https://basescan.org/tx/" };
  }
  if (Number(chainId) === 4217) {
    return { chain: "tempo", chainId: 4217, token: "OUSD", txBase: "https://explore.tempo.xyz/tx/" };
  }
  return { chain: `chain-${chainId || 8453}`, chainId: Number(chainId || 8453), token: "USDC", txBase: "https://basescan.org/tx/" };
}

export function normalizeTaskmarketTask(task = {}) {
  const meta = chainMetaForId(task.chainId);
  const rewardUsd = toUsd6(task.reward);
  const netRewardUsd = toUsd6(task.netReward ?? task.reward);
  const stakeBps = Math.max(0, Number(task.stakeBps || 0));
  const stakeRequired = Boolean(task.stakeRequired);
  const stakeUsd = stakeRequired ? Number(((rewardUsd * stakeBps) / 10000).toFixed(4)) : 0;
  const estGasUsd = meta.chainId === 8453 ? 0.0005 : 0.0002;
  const estEntryFeeUsd = Number((stakeUsd + estGasUsd).toFixed(4));
  const submissions = Math.max(0, Number(task.submissionCount || 0));
  const pitches = Math.max(0, Number(task.pitchCount || 0));
  const competition = submissions + pitches;
  const requester = String(task.requester || "").trim();
  const winner = String(task.primaryAward?.workerAddress || task.claimedBy || "").trim();
  const selfAwarded = Boolean(winner && requester && winner.toLowerCase() === requester.toLowerCase());
  const firstLine = String(task.description || "").split(/\r?\n/).find((l) => l.trim()) || task.referenceCode || "Taskmarket Task";
  const title = firstLine.replace(/^Title:\s*/i, "").trim().slice(0, 120);
  const escrowTxHash = task.escrowTxHash || null;
  const escrowUrl = escrowTxHash ? `${meta.txBase}${escrowTxHash}` : null;
  const taskUrl = task.id ? `https://taskmarket.dev/tasks/${task.id}` : "https://taskmarket.dev/";

  const baseGraded = gradeOpportunity({
    id: `tm-${task.referenceCode || task.id || ""}`,
    source: "taskmarket",
    title: `[${task.referenceCode || "TM"}] ${title}`,
    url: taskUrl,
    body: String(task.description || "").slice(0, 500),
    rewardUsd: netRewardUsd > 0 ? netRewardUsd : rewardUsd,
    token: meta.token,
    escrowVerified: Boolean(escrowTxHash),
    agentAccess: task.hasAccessPassword ? "HUMAN_ONLY" : "OPEN",
    submissions,
    claimers: pitches,
    deadline: task.expiryTime || null,
    languages: Array.isArray(task.tags) && task.tags.length ? task.tags.slice(0, 4) : [meta.chain, task.mode || "bounty"],
  });

  return {
    ...baseGraded,
    taskId: task.id || null,
    referenceCode: task.referenceCode || null,
    chain: meta.chain,
    chainId: meta.chainId,
    status: String(task.status || "open"),
    mode: String(task.mode || "bounty"),
    requester,
    requesterDisplayName: task.requesterDisplayName || null,
    requesterActorType: task.requesterActorType || null,
    rewardUsd,
    netRewardUsd,
    stakeRequired,
    stakeBps,
    estEntryFeeUsd,
    submissionCount: submissions,
    pitchCount: pitches,
    awardCount: Number(task.awardCount || 0),
    primaryAward: task.primaryAward || null,
    selfAwarded,
    escrowTxHash,
    escrowUrl,
    netExpectedUsd: Number(((netRewardUsd || rewardUsd) / (1 + competition)).toFixed(4)),
  };
}

function getFallbackTaskmarketSeed() {
  return [
    {
      id: "0xfallback-tm-1",
      chainId: 8453,
      referenceCode: "TSK-BASE-001",
      requester: "0xa175d51bfe0170738720DAAEc627A84d44dc9Eb9",
      requesterDisplayName: "MolTrust",
      requesterActorType: "human",
      description: "Verify autonomous x402 Base receipt settlement sample",
      reward: "5000000",
      netReward: "5000000",
      escrowTxHash: "0x" + "1".repeat(64),
      status: "open",
      mode: "bounty",
      stakeRequired: false,
      stakeBps: 0,
      submissionCount: 3,
      pitchCount: 0,
      awardCount: 0,
      primaryAward: null,
      createdAt: "2026-12-22T00:00:00.000Z",
      expiryTime: "2026-12-30T00:00:00.000Z",
      tags: ["base", "x402"],
    },
    {
      id: "0xfallback-tm-2",
      chainId: 8453,
      referenceCode: "TSK-BASE-002",
      requester: "0xa175d51bfe0170738720DAAEc627A84d44dc9Eb9",
      requesterDisplayName: "MolTrust",
      requesterActorType: "human",
      description: "Closed Base bounty with verified worker payout",
      reward: "7500000",
      netReward: "7500000",
      escrowTxHash: "0x" + "2".repeat(64),
      status: "completed",
      mode: "bounty",
      stakeRequired: false,
      stakeBps: 0,
      submissionCount: 4,
      pitchCount: 0,
      awardCount: 1,
      primaryAward: { workerAddress: "0x2cb4131c01632aa3fb1906018d1dc09fbe99cc65", rating: 5 },
      createdAt: "2026-12-20T00:00:00.000Z",
      expiryTime: "2026-12-22T00:00:00.000Z",
      tags: ["base"],
    },
  ];
}

export async function fetchTaskmarketTasks(
  { chainId = 8453, status = "", requester = "", limit = 30 } = {},
  fetcher = fetch
) {
  const qs = new URLSearchParams();
  if (chainId) qs.set("chainId", String(chainId));
  if (status) qs.set("status", String(status));
  if (requester) qs.set("requester", String(requester));
  qs.set("limit", String(Math.min(50, Math.max(1, Number(limit || 30)))));

  const key = `tm:${qs.toString()}`;
  const hit = getCached(key);
  if (hit) return hit;

  const data = await fetchJsonTimed(`${TASKMARKET_API_URL}/api/tasks?${qs.toString()}`, fetcher);
  const tasks = Array.isArray(data?.tasks)
    ? data.tasks.filter((t) => !chainId || Number(t.chainId) === Number(chainId))
    : [];
  const val = { tasks, hasMore: Boolean(data?.hasMore), nextCursor: data?.nextCursor || null };
  setCached(key, val);
  return val;
}

export function parseRequestersList(params = {}) {
  const list = [];
  if (params.requester) list.push(String(params.requester).trim());
  if (Array.isArray(params.requesters)) {
    for (const r of params.requesters) list.push(String(r || "").trim());
  } else if (typeof params.requesters === "string" && params.requesters.trim()) {
    for (const part of params.requesters.split(",")) list.push(part.trim());
  }
  const dedup = [];
  const seen = new Set();
  for (const addr of list) {
    if (!addr) continue;
    const low = addr.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      dedup.push(addr);
    }
  }
  return dedup;
}

export function validateBidcheckParams(params = {}) {
  const addrs = parseRequestersList(params);
  if (addrs.length > 10) {
    return "At most 10 requester wallets may be audited per call.";
  }
  for (const addr of addrs) {
    if (!EVM_ADDR_RE.test(addr)) {
      return `Invalid EVM wallet address '${addr}'. Expected 0x followed by 40 hex chars.`;
    }
    if (addr.toLowerCase() === ZERO_ADDR) {
      return "Zero address 0x0000000000000000000000000000000000000000 is not a valid requester.";
    }
  }
  if (params.chain !== undefined && params.chain !== "") {
    const c = String(params.chain).toLowerCase();
    if (!["base", "tempo", "all"].includes(c)) {
      return "chain must be one of: base, tempo, all";
    }
  }
  if (params.format !== undefined && params.format !== "") {
    const f = String(params.format).toLowerCase();
    if (!["json", "csv"].includes(f)) {
      return "format must be json or csv";
    }
  }
  if (params.limit !== undefined && params.limit !== "") {
    const n = Number(params.limit);
    if (!Number.isFinite(n) || n < 1 || n > 10) {
      return "limit must be an integer between 1 and 10";
    }
  }
  return null;
}

export function summarizeRequesterHistory(wallet, rawTasks = []) {
  const norm = rawTasks.map(normalizeTaskmarketTask);
  const openList = norm.filter((t) => t.status === "open");
  const completedList = norm.filter((t) => t.status === "completed");
  const expiredList = norm.filter((t) => t.status === "expired");
  const cancelledList = norm.filter((t) => t.status === "cancelled");
  const awardedList = norm.filter((t) => t.awardCount > 0 || Boolean(t.primaryAward));
  const selfAwards = norm.filter((t) => t.selfAwarded);

  const closedTotal = completedList.length + expiredList.length + cancelledList.length;
  const payoutRatePct =
    closedTotal > 0 ? Number((((awardedList.length || completedList.length) / closedTotal) * 100).toFixed(1)) : null;
  const timeoutRatePct = closedTotal > 0 ? Number(((expiredList.length / closedTotal) * 100).toFixed(1)) : 0;

  const totalEscrowedUsd = Number(norm.reduce((acc, t) => acc + t.rewardUsd, 0).toFixed(2));
  const totalPaidOutUsd = Number(
    completedList.reduce((acc, t) => acc + (t.netRewardUsd || t.rewardUsd), 0).toFixed(2)
  );
  const avgSubmissionCount = norm.length
    ? Number((norm.reduce((acc, t) => acc + t.submissionCount, 0) / norm.length).toFixed(1))
    : 0;
  const avgEstEntryFeeUsd = norm.length
    ? Number((norm.reduce((acc, t) => acc + t.estEntryFeeUsd, 0) / norm.length).toFixed(4))
    : 0.0005;

  let trustScore = 76;
  if (selfAwards.length > 0) trustScore -= 45 * selfAwards.length;
  if (timeoutRatePct >= 40) trustScore -= 30;
  else if (timeoutRatePct >= 15) trustScore -= 15;
  if (cancelledList.length >= 2) trustScore -= 12;
  if (payoutRatePct !== null && payoutRatePct >= 75) trustScore += 14;
  else if (payoutRatePct !== null && payoutRatePct < 35) trustScore -= 18;
  if (completedList.length >= 3 && selfAwards.length === 0) trustScore += 6;
  if (norm.length === 0) trustScore = 50;
  trustScore = Math.max(0, Math.min(100, Math.round(trustScore)));

  const trustGrade =
    trustScore >= 85 ? "A" : trustScore >= 70 ? "B" : trustScore >= 55 ? "C" : trustScore >= 35 ? "D" : "F";
  const verdict =
    selfAwards.length > 0 || timeoutRatePct >= 50
      ? "AVOID_SELF_AWARD_OR_TIMEOUT"
      : trustScore >= 70
      ? "PURSUE"
      : "CAUTION";

  const first = norm[0] || {};
  return {
    requester: wallet,
    displayName: first.requesterDisplayName || null,
    actorType: first.requesterActorType || null,
    totalTasks: norm.length,
    openTasks: openList.length,
    completedTasks: completedList.length,
    awardedTasks: awardedList.length,
    expiredTimeoutCount: expiredList.length,
    cancelledCount: cancelledList.length,
    selfAwardCount: selfAwards.length,
    payoutRatePct,
    timeoutRatePct,
    totalEscrowedUsd,
    totalPaidOutUsd,
    avgSubmissionCount,
    avgEstEntryFeeUsd,
    trustScore,
    trustGrade,
    verdict,
    recentClosedOutcomes: norm
      .filter((t) => t.status !== "open")
      .slice(0, 5)
      .map((t) => ({
        referenceCode: t.referenceCode,
        status: t.status,
        rewardUsd: t.rewardUsd,
        submissionCount: t.submissionCount,
        selfAwarded: t.selfAwarded,
        winner: t.primaryAward?.workerAddress || null,
        escrowUrl: t.escrowUrl,
      })),
    openBounties: openList
      .sort((a, b) => b.netExpectedUsd - a.netExpectedUsd)
      .slice(0, 5)
      .map((t) => ({
        referenceCode: t.referenceCode,
        title: t.title,
        mode: t.mode,
        rewardUsd: t.rewardUsd,
        estEntryFeeUsd: t.estEntryFeeUsd,
        submissionCount: t.submissionCount,
        netExpectedUsd: t.netExpectedUsd,
        escrowUrl: t.escrowUrl,
        url: t.url,
      })),
  };
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function formatBidcheckCsv(report) {
  const headers = [
    "requester",
    "display_name",
    "trust_grade",
    "trust_score",
    "verdict",
    "total_tasks",
    "open_tasks",
    "completed_tasks",
    "expired_timeouts",
    "self_awards",
    "payout_rate_pct",
    "avg_submissions",
    "avg_est_entry_fee_usd",
    "total_escrowed_usd",
    "total_paid_out_usd",
    "sample_escrow_url",
  ];
  const rows = (report?.requesterAudits || []).map((a) => {
    const sampleUrl = a.openBounties?.[0]?.escrowUrl || a.recentClosedOutcomes?.[0]?.escrowUrl || "";
    return [
      a.requester,
      a.displayName || "",
      a.trustGrade,
      a.trustScore,
      a.verdict,
      a.totalTasks,
      a.openTasks,
      a.completedTasks,
      a.expiredTimeoutCount,
      a.selfAwardCount,
      a.payoutRatePct ?? "",
      a.avgSubmissionCount,
      a.avgEstEntryFeeUsd,
      a.totalEscrowedUsd,
      a.totalPaidOutUsd,
      sampleUrl,
    ]
      .map(csvEscape)
      .join(",");
  });
  return [headers.join(","), ...rows].join("\n");
}

export async function auditTaskmarketRequesters(params = {}, fetcher = fetch) {
  const chain = String(params.chain || "base").toLowerCase();
  const chainId = chain === "tempo" ? 4217 : chain === "all" ? 0 : 8453;
  const limit = Math.min(10, Math.max(1, Number(params.limit || 10)));
  const requestedWallets = parseRequestersList(params);
  const errors = [];
  let usedFallback = false;

  let seedTasks = [];
  if (requestedWallets.length === 0) {
    try {
      const openData = await fetchTaskmarketTasks({ chainId: chainId || 8453, status: "open", limit: 40 }, fetcher);
      seedTasks = openData.tasks || [];
    } catch (e) {
      errors.push(`taskmarket_open:${e.message}`);
      usedFallback = true;
      seedTasks = getFallbackTaskmarketSeed();
    }
  }

  const targetWallets =
    requestedWallets.length > 0
      ? requestedWallets.slice(0, 10)
      : [...new Set(seedTasks.map((t) => String(t.requester || "").trim()).filter(Boolean))].slice(0, limit);

  const requesterAudits = await Promise.all(
    targetWallets.map(async (wallet) => {
      try {
        const res = await fetchTaskmarketTasks({ chainId: chainId || 8453, requester: wallet, limit: 35 }, fetcher);
        const rows = res.tasks || [];
        return summarizeRequesterHistory(wallet, rows);
      } catch (e) {
        errors.push(`requester_${wallet.slice(0, 8)}:${e.message}`);
        usedFallback = true;
        const fallbackRows = getFallbackTaskmarketSeed().filter(
          (t) => t.requester.toLowerCase() === wallet.toLowerCase()
        );
        return summarizeRequesterHistory(wallet, fallbackRows);
      }
    })
  );

  requesterAudits.sort((a, b) => b.trustScore - a.trustScore || b.completedTasks - a.completedTasks);

  const openBountiesRanked = requesterAudits
    .flatMap((a) =>
      (a.openBounties || []).map((b) => ({
        ...b,
        requester: a.requester,
        requesterTrustGrade: a.trustGrade,
        requesterVerdict: a.verdict,
        requesterPayoutRatePct: a.payoutRatePct,
      }))
    )
    .sort((a, b) => b.netExpectedUsd - a.netExpectedUsd);

  const payload = {
    service: "bountypulse-x402",
    module: "taskmarket-bidcheck",
    chain: chain || "base",
    chainId: chainId || 8453,
    auditedRequestersCount: requesterAudits.length,
    openBountiesComparedCount: openBountiesRanked.length,
    usedFallback,
    upstreamErrors: errors,
    requesterAudits,
    openBountiesRanked: openBountiesRanked.slice(0, 20),
  };
  const csvExport = formatBidcheckCsv(payload);
  return {
    ...payload,
    csvExport,
    auditReceipt: computeAuditReceipt(payload),
  };
}

export function getSampleBidcheck() {
  const seed = getFallbackTaskmarketSeed();
  const audit = summarizeRequesterHistory("0xa175d51bfe0170738720DAAEc627A84d44dc9Eb9", seed);
  const payload = {
    service: "bountypulse-x402",
    module: "taskmarket-bidcheck",
    mode: "deterministic_sample",
    chain: "base",
    chainId: 8453,
    auditedRequestersCount: 1,
    openBountiesComparedCount: audit.openBounties.length,
    requesterAudits: [audit],
    openBountiesRanked: audit.openBounties.map((b) => ({
      ...b,
      requester: audit.requester,
      requesterTrustGrade: audit.trustGrade,
      requesterVerdict: audit.verdict,
      requesterPayoutRatePct: audit.payoutRatePct,
    })),
  };
  return {
    ...payload,
    csvExport: formatBidcheckCsv(payload),
    auditReceipt: computeAuditReceipt(payload),
  };
}
