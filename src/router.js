/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  auditBountyTarget,
  fetchLiveBountyFeed,
  getGrantsFeed,
  getSampleAudit,
  getSampleFeed,
  getSampleGrants,
  validateAuditParams,
  validateFeedParams,
} from "./bountyEngine.js";
import {
  BOUNTYPULSE_GUIDES,
  CANONICAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildLlmsTxt, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, { "Content-Type": "text/html; charset=utf-8" });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("bounty.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] || (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({ req, res, baseUrl, amountAtomic, description, bazaarMeta, validateInput, runner }) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    return sendJson(req, res, 402, body, { "PAYMENT-REQUIRED": encodeBase64Json(body) });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({ success: true, payer: settled.payer, settlement: settled.settlement });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const parsedUrl = new URL(req.url, baseUrl);
  const pathname = parsedUrl.pathname;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const isGetOrHead = req.method === "GET" || req.method === "HEAD";

  if (pathname === "/api/health" && isGetOrHead) {
    return sendJson(req, res, 200, {
      status: "ok",
      service: SERVICE_ID,
      version: SERVICE_VERSION,
      payTo: PAY_TO_ADDRESS,
      ens: "gewenbo.eth",
      network: "eip155:8453",
    });
  }

  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") && isGetOrHead) {
    return sendJson(req, res, 200, buildX402Catalog(baseUrl));
  }

  if (pathname === "/.well-known/mcp.json" && isGetOrHead) {
    return sendJson(req, res, 200, {
      $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
      name: `io.github.gewenbo01-debug/${SERVICE_ID}`,
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
      tools: MCP_TOOLS,
    });
  }

  if (pathname === "/.well-known/agent-card.json" && isGetOrHead) {
    return sendJson(req, res, 200, {
      name: SERVICE_NAME,
      url: baseUrl,
      version: SERVICE_VERSION,
      capabilities: { streaming: false, x402: true, mcp: true },
      skills: MCP_TOOLS.map((t) => ({ id: t.name, name: t.annotations?.title || t.name, description: t.description })),
    });
  }

  if (pathname === "/openapi.json" && isGetOrHead) {
    return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
  }

  if (pathname === "/llms.txt" && isGetOrHead) {
    return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
  }

  if (pathname === "/robots.txt" && isGetOrHead) {
    return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`, {
      "Content-Type": "text/plain; charset=utf-8",
    });
  }

  if (pathname === "/sitemap.xml" && isGetOrHead) {
    const urls = [`${baseUrl}/`, `${baseUrl}/report`, ...BOUNTYPULSE_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc></url>`)
      .join("\n")}\n</urlset>\n`;
    return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
  }

  if (pathname === "/icon.svg" && isGetOrHead) {
    const svg = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"), "utf8");
    return sendRaw(req, res, 200, svg, { "Content-Type": "image/svg+xml; charset=utf-8" });
  }

  if (pathname === "/og.png" && isGetOrHead) {
    const ogPath = path.join(PUBLIC_DIR, "og.png");
    if (fs.existsSync(ogPath)) {
      return sendRaw(req, res, 200, fs.readFileSync(ogPath), { "Content-Type": "image/png" });
    }
    return sendJson(req, res, 404, { error: "og.png not generated yet" });
  }

  if (pathname === "/api/sample/feed" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleFeed());
  }
  if (pathname === "/api/sample/audit" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleAudit());
  }
  if (pathname === "/api/sample/grants" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleGrants());
  }

  if (pathname === "/api/preview/feed" && isGetOrHead) {
    const err = validateFeedParams(query);
    if (err) return sendJson(req, res, 400, { error: err });
    const data = await fetchLiveBountyFeed({
      source: query.source || "all",
      minRewardUsd: query.minRewardUsd || 0,
      maxCompetition: query.maxCompetition || 1000,
      agentOnly: query.agentOnly === "true",
      excludeSlop: query.excludeSlop !== "false",
      limit: Math.min(8, Number(query.limit || 8)),
    });
    return sendJson(req, res, 200, data);
  }

  if (pathname === "/api/preview/audit" && isGetOrHead) {
    const err = validateAuditParams(query);
    if (err) return sendJson(req, res, 400, { error: err });
    try {
      const data = await auditBountyTarget(query);
      return sendJson(req, res, 200, data);
    } catch (e) {
      return sendJson(req, res, 400, { error: e.message });
    }
  }

  if (pathname === "/api/bounties/feed" && (isGetOrHead || req.method === "POST")) {
    const params = req.method === "POST" ? { ...query, ...(await readJsonBody(req)) } : query;
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.feedAtomic,
      description: "Live escrow-verified & anti-slop filtered bounty feed ($0.005 Base USDC)",
      bazaarMeta: { queryParams: { source: "all", excludeSlop: "true" } },
      validateInput: () => validateFeedParams(params),
      runner: () =>
        fetchLiveBountyFeed({
          source: params.source || "all",
          minRewardUsd: params.minRewardUsd || 0,
          maxCompetition: params.maxCompetition || 1000,
          agentOnly: params.agentOnly === "true" || params.agentOnly === true,
          excludeSlop: params.excludeSlop !== "false" && params.excludeSlop !== false,
          language: params.language || "",
          limit: params.limit || 20,
        }),
    });
  }

  if (pathname === "/api/bounties/audit" && (isGetOrHead || req.method === "POST")) {
    const params = req.method === "POST" ? { ...query, ...(await readJsonBody(req)) } : query;
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.auditAtomic,
      description: "Single bounty issue/listing escrow, bot saturation & trap audit ($0.004 Base USDC)",
      bazaarMeta: { queryParams: { url: "https://github.com/radumarias/rencfs/issues/3" } },
      validateInput: () => validateAuditParams(params),
      runner: () => auditBountyTarget(params),
    });
  }

  if (pathname === "/api/grants/feed" && (isGetOrHead || req.method === "POST")) {
    const params = req.method === "POST" ? { ...query, ...(await readJsonBody(req)) } : query;
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.grantsAtomic,
      description: "Active Web3 & open-source grants feed with ticket sizes & eligibility ($0.003 Base USDC)",
      bazaarMeta: { queryParams: { ecosystem: "Base" } },
      validateInput: () => null,
      runner: () =>
        getGrantsFeed({
          ecosystem: params.ecosystem || "",
          minUsd: params.minUsd || 0,
          soloOnly: params.soloOnly === "true" || params.soloOnly === true,
          limit: params.limit || 15,
        }),
    });
  }

  if (pathname === "/api/kit-manifest" && isGetOrHead) {
    return sendJson(req, res, 200, getKitManifest());
  }

  if (pathname === "/api/sample-kit" && isGetOrHead) {
    return sendRaw(req, res, 200, buildSampleZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="bountypulse-sample-kit-v1.0.zip"',
    });
  }

  if (pathname === "/api/verify-tx" && req.method === "POST") {
    const body = await readJsonBody(req);
    const result = await verifyOnChainStablecoinOrder({ chain: body.chain || "base", txHash: body.txHash || "" });
    return sendJson(req, res, result.status, result);
  }

  if (pathname === "/api/download-kit" && isGetOrHead) {
    const verified = verifyKitToken(query.token || "");
    if (!verified.valid) {
      return sendJson(req, res, 403, { error: "Invalid or missing download token", reason: verified.reason });
    }
    return sendRaw(req, res, 200, buildZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="bountypulse-hunter-kit-v1.0.zip"',
    });
  }

  if (pathname === "/mcp" && req.method === "POST") {
    const body = await readJsonBody(req);
    const out = await handleMcpRequest({ body, headers: req.headers, baseUrl });
    return sendJson(req, res, out.status, out.body, out.headers || {});
  }

  if (pathname === "/mcp" && isGetOrHead) {
    return sendJson(req, res, 200, {
      name: SERVICE_NAME,
      transport: "streamable-http",
      endpoint: `${baseUrl}/mcp`,
      tools: MCP_TOOLS.map((t) => t.name),
    });
  }

  if (pathname === "/badge.svg" && isGetOrHead) {
    const audit = query.url || query.title ? await auditBountyTarget(query).catch(() => getSampleAudit()) : getSampleAudit();
    return sendRaw(req, res, 200, renderBadgeSvg(audit), { "Content-Type": "image/svg+xml; charset=utf-8" });
  }

  if (pathname === "/report" && isGetOrHead) {
    const audit = query.url || query.title ? await auditBountyTarget(query).catch(() => getSampleAudit()) : getSampleAudit();
    return sendHtml(req, res, 200, renderReportPage(audit));
  }

  if (pathname.startsWith("/guides/") && isGetOrHead) {
    const slug = decodeURIComponent(pathname.slice(8).replace(/\/+$/, ""));
    const guide = BOUNTYPULSE_GUIDES.find((g) => g.slug === slug);
    if (!guide) return sendJson(req, res, 404, { error: "Guide not found", slug });
    return sendHtml(req, res, 200, renderGuidePage(guide));
  }

  if (pathname === "/" && isGetOrHead) {
    const liveFeed = await fetchLiveBountyFeed({ limit: 6 }).catch(() => getSampleFeed());
    const grantsFeed = getGrantsFeed({ limit: 6 });
    return sendHtml(req, res, 200, renderHomePage({ liveFeed, grantsFeed }));
  }

  return sendJson(req, res, 404, { error: "Not Found", path: pathname });
}
