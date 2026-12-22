#!/usr/bin/env node
/**
 * BountyPulse x402 CLI & local stdio MCP Server v1.1.0.
 * Usage:
 *   npx -y github:gewenbo01-debug/bountypulse-x402 --bidcheck [--requester 0x...] [--csv]
 *   npx -y github:gewenbo01-debug/bountypulse-x402 --feed --agent-only
 *   npx -y github:gewenbo01-debug/bountypulse-x402 --audit https://github.com/radumarias/rencfs/issues/3
 *   npx -y github:gewenbo01-debug/bountypulse-x402 --grants --ecosystem Base
 *   npx -y github:gewenbo01-debug/bountypulse-x402 --stdio
 */

import readline from "node:readline";
import {
  auditBountyTarget,
  auditTaskmarketRequesters,
  fetchLiveBountyFeed,
  getGrantsFeed,
  getSampleBidcheck,
} from "../src/bountyEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--feed") out.feed = true;
    else if (a === "--bidcheck") out.bidcheck = true;
    else if (a === "--requester" && argv[i + 1]) out.requester = argv[++i];
    else if (a === "--chain" && argv[i + 1]) out.chain = argv[++i];
    else if (a === "--csv") out.csv = true;
    else if (a === "--sample") out.sample = true;
    else if (a === "--agent-only") out.agentOnly = true;
    else if (a === "--include-slop") out.excludeSlop = false;
    else if (a === "--source" && argv[i + 1]) out.source = argv[++i];
    else if (a === "--min-reward" && argv[i + 1]) out.minRewardUsd = Number(argv[++i]);
    else if (a === "--language" && argv[i + 1]) out.language = argv[++i];
    else if (a === "--audit" && argv[i + 1]) out.audit = argv[++i];
    else if (a === "--grants") out.grants = true;
    else if (a === "--ecosystem" && argv[i + 1]) out.ecosystem = argv[++i];
    else if (a === "--limit" && argv[i + 1]) out.limit = Number(argv[++i]);
    else if (a === "--help" || a === "-h") out.help = true;
  }
  return out;
}

async function runStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const req = JSON.parse(trimmed);
      const isNotification = req.id === undefined || req.id === null;
      const res = await handleMcpRequest({ body: req });
      if (!isNotification) process.stdout.write(`${JSON.stringify(res.body)}\n`);
    } catch (err) {
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.stdio) return runStdio();
  if (args.help) {
    console.log(
      "BountyPulse x402 CLI — --bidcheck [--requester 0x...] [--csv] [--sample], --feed [--agent-only], --audit <url>, --grants [--ecosystem Base], --stdio"
    );
    return;
  }
  if (args.bidcheck) {
    const res = args.sample
      ? getSampleBidcheck()
      : await auditTaskmarketRequesters({
          requester: args.requester || "",
          chain: args.chain || "base",
          limit: args.limit || 5,
        });
    console.log(args.csv ? res.csvExport : JSON.stringify(res, null, 2));
    return;
  }
  if (args.audit) {
    const res = await auditBountyTarget({ url: args.audit });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (args.grants) {
    const res = getGrantsFeed({ ecosystem: args.ecosystem || "", limit: args.limit || 10 });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  const res = await fetchLiveBountyFeed({
    source: args.source || "all",
    agentOnly: Boolean(args.agentOnly),
    excludeSlop: args.excludeSlop !== false,
    minRewardUsd: args.minRewardUsd || 0,
    language: args.language || "",
    limit: args.limit || 10,
  });
  console.log(JSON.stringify(res, null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
