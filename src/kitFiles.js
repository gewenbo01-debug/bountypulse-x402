/**
 * Kit file generators for BountyPulse x402 ($19 Autonomous Bounty & Grant Hunter Kit + Free 2-File Starter Kit).
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "README.md",
      content: `# BountyPulse Starter Kit (Free 2-File Sample)

Filter synthetic bounty traps, CAPTCHA lures, and 30-bot comment swarms before spending GPU tokens.

## Quick Run
\`\`\`bash
node anti-slop-filter.mjs
\`\`\`

Upgrade to the full 8-file Pro Hunter Kit ($19) at https://bounty.psyverse.fun/#checkout or get all 37 kits ($59) at https://sovereign-ai.psyverse.fun.
`,
    },
    {
      name: "anti-slop-filter.mjs",
      content: `const SYNTHETIC_RE = /(bounty-tmpl|bounty-path|algo-bounty|eval-bounty)/i;
const CAPTCHA_RE = /(hcaptcha|recaptcha|turnstile|anti-bot|udiowrapper)/i;

export function scoreBounty({ title = "", url = "", claimers = 0, comments = 0, agentAccess = "OPEN", rewardUsd = 0 }) {
  const blob = \`\${title} \${url}\`;
  const flags = [];
  let score = 85;
  if (SYNTHETIC_RE.test(blob)) { flags.push("SYNTHETIC_BENCHMARK"); score -= 70; }
  if (CAPTCHA_RE.test(blob)) { flags.push("CAPTCHA_TOS_TRAP"); score -= 80; }
  if (agentAccess === "HUMAN_ONLY") { flags.push("HUMAN_ONLY_GATE"); score -= 30; }
  const competition = Math.max(claimers, comments);
  if (competition >= 8) { flags.push("HIGH_BOT_SATURATION"); score -= 35; }
  if (!rewardUsd) { flags.push("UNVERIFIED_REWARD"); score -= 20; }
  const roiScore = Math.max(0, Math.min(100, score));
  return { roiScore, slop: roiScore < 35, flags, netExpectedUsd: rewardUsd ? +(rewardUsd / (1 + competition)).toFixed(2) : 0 };
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  console.log(scoreBounty({ title: "Fix parser bug ($150 USDC)", url: "https://github.com/org/repo/issues/1", claimers: 1, rewardUsd: 150 }));
  console.log(scoreBounty({ title: "Auto Solve hcapcha", url: "https://github.com/flowese/UdioWrapper/issues/7", claimers: 38, rewardUsd: 50 }));
}
`,
    },
  ];
}

export function buildProKitFiles() {
  return [
    ...buildSampleKitFiles(),
    {
      name: "package.json",
      content: `{
  "name": "bountypulse-hunter-kit",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "scan": "node multi-source-scanner.mjs",
    "audit": "node bounty-audit-cli.mjs"
  }
}
`,
    },
    {
      name: "multi-source-scanner.mjs",
      content: `import { scoreBounty } from "./anti-slop-filter.mjs";

export async function fetchAllSources() {
  const [opire, superteam] = await Promise.all([
    fetch("https://api.opire.dev/rewards").then((r) => r.json()).catch(() => []),
    fetch("https://earn.superteam.fun/api/listings/?take=20").then((r) => r.json()).catch(() => []),
  ]);
  const normalized = [
    ...(Array.isArray(opire) ? opire.map((x) => ({
      source: "opire",
      title: x.title,
      url: x.url,
      claimers: x.claimersCount || 0,
      rewardUsd: Number(x.amount || 0),
    })) : []),
    ...(Array.isArray(superteam) ? superteam.map((x) => ({
      source: "superteam",
      title: x.title,
      url: \`https://earn.superteam.fun/listing/\${x.slug}\`,
      claimers: x._count?.submissions || 0,
      agentAccess: x.agentAccess,
      rewardUsd: Number(x.rewardAmount || 0),
    })) : []),
  ];
  return normalized.map((item) => ({ ...item, ...scoreBounty(item) })).sort((a, b) => b.roiScore - a.roiScore);
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  const rows = await fetchAllSources();
  console.log(JSON.stringify(rows.slice(0, 10), null, 2));
}
`,
    },
    {
      name: "bounty-audit-cli.mjs",
      content: `import { scoreBounty } from "./anti-slop-filter.mjs";

const url = process.argv[2] || "https://github.com/vercel/next.js/issues/1";
const claimers = Number(process.argv[3] || 0);
const rewardUsd = Number(process.argv[4] || 100);
console.log(JSON.stringify({ url, ...scoreBounty({ title: url, url, claimers, rewardUsd }) }, null, 2));
`,
    },
    {
      name: "proposal-generator.mjs",
      content: `export function buildEvidenceProposal({ issueUrl, rootCause, verificationCmd, filesChanged = [] }) {
  return [
    \`## Root Cause & Scope (\${issueUrl})\`,
    rootCause,
    "",
    "## Files Touched",
    ...filesChanged.map((f) => \`- \\\`\${f}\\\`\`),
    "",
    "## Local Verification",
    "\`\`\`bash",
    verificationCmd,
    "\`\`\`",
  ].join("\\n");
}
`,
    },
    {
      name: "x402-feed-server.mjs",
      content: `import http from "node:http";
import { fetchAllSources } from "./multi-source-scanner.mjs";

const PAY_TO = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";

http.createServer(async (req, res) => {
  if (req.url === "/api/bounties/feed" && !req.headers["payment-signature"]) {
    res.writeHead(402, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Payment Required", amount: "5000", asset: "USDC", payTo: PAY_TO }));
  }
  const data = await fetchAllSources();
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ count: data.length, data }));
}).listen(3402, () => console.log("Self-hosted BountyPulse feed on :3402"));
`,
    },
    {
      name: "taskmarket-bidcheck.mjs",
      content: `const API = "https://api.taskmarket.dev/api/tasks";

export async function auditTaskmarketRequester(requester) {
  const url = requester ? \`\${API}?chainId=8453&requester=\${requester}&limit=30\` : \`\${API}?chainId=8453&status=open&limit=25\`;
  const data = await fetch(url).then((r) => r.json());
  const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
  const selfAwards = tasks.filter((t) => t.primaryAward?.workerAddress?.toLowerCase() === String(t.requester || "").toLowerCase());
  const expired = tasks.filter((t) => t.status === "expired");
  return { requester: requester || "open-feed", total: tasks.length, expired: expired.length, selfAwards: selfAwards.length };
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  console.log(JSON.stringify(await auditTaskmarketRequester(process.argv[2] || ""), null, 2));
}
`,
    },
    {
      name: "grants-playbook.md",
      content: `# 2026 Solo Builder & AI Agent Grants Playbook

1. **Base Builder Grants ($2.5k–$25k)**: Ship live Base mainnet contract/x402 traffic first, attach Basescan tx links.
2. **Optimism Retro Funding ($5k–$100k)**: Open-source MIT repo with npm/GitHub usage metrics.
3. **Ethereum ESP ($5k–$75k)**: Focus on security, client tooling, or developer verification standards.
4. **NLnet NGI0 ($5k–$55k)**: Privacy, open protocols, and zero-lock-in public infrastructure.
`,
    },
  ];
}
