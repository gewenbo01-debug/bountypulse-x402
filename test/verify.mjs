import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  auditBountyTarget,
  formatBidcheckCsv,
  getGrantsFeed,
  getSampleBidcheck,
  gradeOpportunity,
  normalizeTaskmarketTask,
  parseGithubIssueUrl,
  summarizeRequesterHistory,
  validateBidcheckParams,
} from "../src/bountyEngine.js";
import { EVM_PAYMENT_CHAINS, PAY_TO_ADDRESS } from "../src/config.js";
import { routeRequest } from "../src/router.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  issueKitToken,
  matchStablecoinTransferFromReceipt,
  verifyKitToken,
} from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// 1. Anti-slop deterministic grading tests
const synth = gradeOpportunity({
  source: "github",
  title: "Fix path traversal",
  url: "https://github.com/dmarzzz/bounty-tmplpath/issues/1",
  repo: "dmarzzz/bounty-tmplpath",
  rewardUsd: 100,
});
assert.equal(synth.slop, true);
assert.ok(synth.flags.includes("SYNTHETIC_BENCHMARK_REPO"));

const captcha = gradeOpportunity({
  source: "opire",
  title: "500 Server Error - Auto Solve hcapcha",
  url: "https://github.com/flowese/UdioWrapper/issues/7",
  claimers: 38,
});
assert.equal(captcha.slop, true);
assert.equal(captcha.agentExecutable, false);
assert.ok(captcha.flags.includes("CAPTCHA_OR_ANTIBOT_TOS_TRAP"));

const clean = gradeOpportunity({
  source: "opire",
  title: "Add Rust streaming codec",
  url: "https://github.com/org/cool-repo/issues/42",
  rewardUsd: 250,
  escrowVerified: true,
  claimers: 0,
});
assert.equal(clean.slop, false);
assert.equal(clean.agentExecutable, true);
assert.equal(clean.grade, "A");

// 2. Taskmarket Bidcheck requester history, self-award & CSV checks
const requesterWallet = "0xA175d51bfe0170738720DAAEc627A84d44dc9Eb9";
const normTm = normalizeTaskmarketTask({
  id: "0xabc",
  chainId: 8453,
  referenceCode: "TSK-TEST-1",
  requester: requesterWallet,
  description: "Title: Build Base audit tool\nDetails...",
  reward: "5000000",
  netReward: "5000000",
  escrowTxHash: "0x" + "a".repeat(64),
  status: "completed",
  mode: "bounty",
  stakeRequired: true,
  stakeBps: 500,
  submissionCount: 4,
  awardCount: 1,
  primaryAward: { workerAddress: requesterWallet },
});
assert.equal(normTm.rewardUsd, 5);
assert.equal(normTm.selfAwarded, true);
assert.equal(normTm.estEntryFeeUsd, 0.2505);

const reqSummary = summarizeRequesterHistory(requesterWallet, [
  {
    id: "0xabc",
    chainId: 8453,
    referenceCode: "TSK-TEST-1",
    requester: requesterWallet,
    description: "Self award task",
    reward: "5000000",
    netReward: "5000000",
    escrowTxHash: "0x" + "a".repeat(64),
    status: "completed",
    mode: "bounty",
    submissionCount: 4,
    awardCount: 1,
    primaryAward: { workerAddress: requesterWallet },
  },
]);
assert.equal(reqSummary.selfAwardCount, 1);
assert.equal(reqSummary.verdict, "AVOID_SELF_AWARD_OR_TIMEOUT");

const sampleBc = getSampleBidcheck();
assert.equal(sampleBc.auditedRequestersCount, 1);
assert.ok(sampleBc.csvExport.includes("requester,display_name,trust_grade"));
assert.ok(formatBidcheckCsv(sampleBc).includes(sampleBc.requesterAudits[0].requester));

assert.ok(validateBidcheckParams({ requester: "bad-wallet" }));
assert.ok(validateBidcheckParams({ requester: "0x0000000000000000000000000000000000000000" }));
assert.equal(validateBidcheckParams({ requester: requesterWallet, chain: "base", format: "csv" }), null);

// 3. SSRF URL allowlist
assert.equal(parseGithubIssueUrl("http://127.0.0.1:8080/admin").provider, "unsupported_host");
assert.equal(parseGithubIssueUrl("https://github.com/radumarias/rencfs/issues/3").owner, "radumarias");

// 4. Grants feed
const grants = getGrantsFeed({ ecosystem: "Base" });
assert.ok(grants.totalGrants >= 1);

// 5. ZIP & HMAC Token & 5-chain transfer matching
const proZip = buildZipBuffer();
const sampleZip = buildSampleZipBuffer();
assert.equal(proZip.slice(0, 2).toString("utf8"), "PK");
assert.equal(sampleZip.slice(0, 2).toString("utf8"), "PK");

const tok = issueKitToken({ payer: "0x1111", chain: "base", txHash: "0x" + "a".repeat(64), amountUsd: 19 });
assert.equal(verifyKitToken(tok).valid, true);
assert.equal(verifyKitToken(tok + "x").valid, false);

const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const arbMatch = matchStablecoinTransferFromReceipt(
  {
    status: "0x1",
    logs: [
      {
        address: EVM_PAYMENT_CHAINS.arbitrum.tokens.USDT.address,
        topics: [
          transferTopic,
          "0x" + "1".padStart(64, "0"),
          "0x" + PAY_TO_ADDRESS.slice(2).toLowerCase().padStart(64, "0"),
        ],
        data: "0x" + (19_000_000n).toString(16),
      },
    ],
  },
  EVM_PAYMENT_CHAINS.arbitrum,
  19
);
assert.equal(arbMatch.tokenSymbol, "USDT");
assert.equal(arbMatch.amountUsd, 19);

// 6. Offline manual audit
const manual = await auditBountyTarget({ title: "Fix parser ($150 USDC)", rewardUsd: 150, claimers: 0 });
assert.equal(manual.opportunity.slop, false);

// 7. Local HTTP server endpoints + 402-first + pre-settlement 400 + MCP
const server = http.createServer((req, res) => routeRequest(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  const h = await fetch(`${base}/api/health`);
  assert.equal(h.status, 200);
  const hJson = await h.json();
  assert.equal(hJson.version, "1.1.0");
  assert.equal(hJson.mcpTools, 7);

  const bid402 = await fetch(`${base}/api/bounties/bidcheck`);
  assert.equal(bid402.status, 402);
  assert.ok(bid402.headers.get("payment-required"));

  const bid402Post = await fetch(`${base}/api/bounties/bidcheck`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chain: "base" }),
  });
  assert.equal(bid402Post.status, 402);

  const badBid400 = await fetch(`${base}/api/bounties/bidcheck?requester=bad`, {
    headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ dummy: true })).toString("base64") },
  });
  assert.equal(badBid400.status, 400);

  const feed402 = await fetch(`${base}/api/bounties/feed`);
  assert.equal(feed402.status, 402);
  assert.ok(feed402.headers.get("payment-required"));
  const audit402 = await fetch(`${base}/api/bounties/audit`);
  assert.equal(audit402.status, 402);
  const grants402 = await fetch(`${base}/api/grants/feed`);
  assert.equal(grants402.status, 402);

  const sampleR = await fetch(`${base}/api/sample/feed`);
  assert.equal(sampleR.status, 200);
  const sampleBcR = await fetch(`${base}/api/sample/bidcheck`);
  assert.equal(sampleBcR.status, 200);

  const guideR = await fetch(`${base}/guides/taskmarket-base-bounty-requester-audit-api`);
  assert.equal(guideR.status, 200);
  const guideHtml = await guideR.text();
  assert.ok(guideHtml.includes("FAQPage"));

  const zipR = await fetch(`${base}/api/download-kit?token=${encodeURIComponent(tok)}`);
  assert.equal(zipR.status, 200);

  const mcpList = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  const mcpJson = await mcpList.json();
  assert.equal(mcpJson.result.tools.length, 7);
  assert.ok(mcpJson.result.tools.every((t) => t.annotations?.readOnlyHint === true));
  assert.ok(mcpJson.result.tools.every((t) => t.inputSchema?.additionalProperties === false));

  const mcpBc = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "audit_taskmarket_bidcheck", arguments: { sample: true } },
    }),
  });
  const mcpBcJson = await mcpBc.json();
  assert.equal(mcpBcJson.result.structuredContent.module, "taskmarket-bidcheck");
} finally {
  server.close();
}

// 8. Stdio MCP & CLI sample roundtrip
const cliRes = spawnSync("node", [path.join(ROOT, "bin/cli.mjs"), "--stdio"], {
  input: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" }) + "\n",
  encoding: "utf8",
});
assert.equal(cliRes.status, 0);
const parsedCli = JSON.parse(cliRes.stdout.trim());
assert.equal(parsedCli.result.tools.length, 7);

const bcCli = spawnSync("node", [path.join(ROOT, "bin/cli.mjs"), "--bidcheck", "--sample", "--csv"], {
  encoding: "utf8",
});
assert.equal(bcCli.status, 0);
assert.ok(bcCli.stdout.includes("requester,display_name,trust_grade"));

console.log("PASS: All BountyPulse x402 v1.1.0 unit, Bidcheck, anti-slop, SSRF, ZIP, 5-chain, HTTP, 402, and stdio MCP checks passed.");
