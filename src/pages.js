/**
 * Server-rendered UI, shareable report, SVG badge & SEO guide pages for BountyPulse x402.
 */

import {
  BOUNTYPULSE_GUIDES,
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#090d16" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #090d16; --card: #101727; --bd: #1e2e46; --ink: #f8fafc; --muted: #94a3b8; --accent: #10b981; --accent2: #38bdf8; --warn: #fbbf24; --bad: #fb7185; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #06302b 0%, var(--bg) 54%); color: var(--ink); line-height: 1.6; }
    a { color: #6ee7b7; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #2b4258; background: #050811; color: #fff; font-size: 0.94rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #022c22; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #2d4b5e; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #164e3d; color: #a7f3d0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #050811; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    .score-big { font-size: 2.2rem; font-weight: 800; }
    .pos { color: #34d399; font-weight: 700; }
    .neg { color: var(--bad); font-weight: 700; }
    .neu { color: var(--warn); font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🎯 ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="#scanner">Live Scanner</a>
        <a href="#grants">Web3 Grants</a>
        <a href="#x402">x402 & MCP</a>
        <a href="#checkout">Hunter Kit ($19)</a>
        <a href="${HUB_URL}">Sovereign Bundle ($59)</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>Built by <a href="https://psyverse.fun">Gewenbo (gewenbo.eth)</a> · <a href="${GITHUB_REPO_URL}">GitHub</a> · <a href="${PAYMENT_PORTAL}">Payment Portal</a></div>
      <div><a href="${GLAMA_CONNECTOR_URL}"><img src="${GLAMA_BADGE_URL}" alt="BountyPulse x402 MCP connector" height="20" onerror="this.style.display='none'" /></a></div>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage({ liveFeed, grantsFeed }) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${esc(k)}">${esc(v.name)} (${Object.keys(v.tokens).join("/")})</option>`)
    .join("");

  const sampleRows = (liveFeed?.opportunities || [])
    .slice(0, 6)
    .map(
      (o) => `<tr>
        <td><span class="pill">${esc(o.source)}</span></td>
        <td><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.title.slice(0, 64))}</a></td>
        <td>${o.rewardUsd ? `$${esc(o.rewardUsd)} ${esc(o.token)}` : "Unstated"}</td>
        <td>${esc(o.competitionCount)}</td>
        <td class="${o.roiScore >= 70 ? "pos" : o.roiScore >= 40 ? "neu" : "neg"}">${esc(o.roiScore)} (${esc(o.grade)})</td>
        <td>${o.agentExecutable ? '<span class="pos">YES</span>' : '<span class="neg">NO</span>'}</td>
      </tr>`
    )
    .join("");

  const grantRows = (grantsFeed?.grants || [])
    .map(
      (g) => `<tr>
        <td><a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(g.program)}</strong></a></td>
        <td>${esc(g.ecosystem)}</td>
        <td class="pos">$${esc(g.minUsd.toLocaleString())}–$${esc(g.maxUsd.toLocaleString())} ${esc(g.token)}</td>
        <td>${g.soloFriendly ? "Solo-Friendly" : "Team"}</td>
      </tr>`
    )
    .join("");

  const jsonLd = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    url: CANONICAL_URL,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: String(PRICING.kitUsd), priceCurrency: "USD" },
  })}</script>`;

  const bodyHtml = `
    <section class="card">
      <div>
        <span class="pill">Zero API Keys</span>
        <span class="pill">Taskmarket Bidcheck + Opire + Superteam + GitHub</span>
        <span class="pill">$0.003–$0.005 Base USDC x402</span>
        <span class="pill">7 MCP Tools + CLI</span>
      </div>
      <h1>Stop Wasting 12+ Hours on Dead Algora 404s, Self-Award Traps &amp; 38-Bot Swarms</h1>
      <p style="color:#e2e8f0;font-size:1.03rem;">
        Developers and coding agents lose $199/mo and 12 hours chasing synthetic <code>bounty-tmplpath</code> eval repos, Taskmarket timeout requesters, and 38-bot swarms ($0.02–$0.10/call rivals charge 4–20x more). Across 97 trials and 1,000 tests over 14 days, we built deterministic anti-slop &amp; Base requester history auditing—so bots and solo builders verify payouts, self-awards, and $2.5k–$100k grants in 80ms.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
        <a class="btn" href="#scanner">Run Live Bidcheck &amp; Bounty Audit</a>
        <a class="btn btn-ghost" href="/api/sample-kit">Download Free 2-File Starter ZIP</a>
        <a class="btn btn-ghost" href="#checkout">Unlock 9-File Pro Hunter Kit ($19)</a>
      </div>
    </section>

    <section id="scanner" class="card">
      <h2>Live Multi-Source Feed &amp; Single-Issue Anti-Slop Auditor</h2>
      <p>Inspect live Opire, Superteam, and GitHub issues, or paste any GitHub issue URL below to detect synthetic benchmarks, CAPTCHA traps, and bot saturation before writing a single line of code.</p>
      <div class="grid" style="margin-bottom:14px;">
        <div>
          <label class="mono">GitHub Issue or Superteam Listing URL</label>
          <input id="audit-url" value="https://github.com/radumarias/rencfs/issues/3" placeholder="https://github.com/owner/repo/issues/123" />
        </div>
        <div>
          <label class="mono">Taskmarket Base Requester Wallet (Optional 0x...)</label>
          <input id="bidcheck-wallet" placeholder="Omit to scan top active Base requesters" />
        </div>
        <div>
          <label class="mono">Optional Manual Title (if testing offline text)</label>
          <input id="audit-title" placeholder="e.g. Auto Solve hcaptcha or Fix parser ($200 USDC)" />
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">
        <button id="btn-bidcheck" type="button">Run Taskmarket Bidcheck Free</button>
        <button id="btn-audit" type="button" class="btn-ghost">Audit Issue Free</button>
        <button id="btn-feed" type="button" class="btn-ghost">Refresh Live Clean Feed</button>
        <a id="report-link" class="btn btn-ghost" href="/report?mode=bidcheck">Open Shareable Report</a>
      </div>
      <pre id="scan-out" style="margin-top:14px;">Click "Audit Opportunity Free" or "Refresh Live Clean Feed" to inspect live escrow &amp; saturation scoring.</pre>

      <h3 style="margin-top:18px;">Live Snapshot (${esc(liveFeed?.scannedTotal || 0)} scanned · ${esc(liveFeed?.slopBlockedCount || 0)} slop traps blocked)</h3>
      <table>
        <thead><tr><th>Source</th><th>Opportunity</th><th>Reward</th><th>Comp</th><th>ROI</th><th>Agent OK</th></tr></thead>
        <tbody>${sampleRows || '<tr><td colspan="6">Loading live sources...</td></tr>'}</tbody>
      </table>
    </section>

    <section id="grants" class="card">
      <h2>Solo-Friendly Web3 &amp; Open-Source Grants ($1,000 – $100,000)</h2>
      <p>Zero-competition alternative to saturated $50 GitHub sprints: apply directly to open rolling grants that accept working MVPs.</p>
      <table>
        <thead><tr><th>Program</th><th>Ecosystem</th><th>Ticket Size</th><th>Profile</th></tr></thead>
        <tbody>${grantRows}</tbody>
      </table>
    </section>

    <section id="x402" class="card">
      <h2>x402 Pay-Per-Call API &amp; Streamable HTTP / stdio MCP</h2>
      <div class="grid">
        <div>
          <p class="mono"><strong>Paid Base USDC Endpoints:</strong></p>
          <p class="mono">GET|POST /api/bounties/bidcheck ($0.005 USDC)<br/>GET /api/bounties/feed ($0.005 USDC)<br/>GET /api/bounties/audit ($0.004 USDC)<br/>GET /api/grants/feed ($0.003 USDC)</p>
        </div>
        <div>
          <p class="mono"><strong>Remote MCP &amp; Zero-Key CLI:</strong></p>
          <pre>npx -y github:gewenbo01-debug/bountypulse-x402 --bidcheck
npx -y github:gewenbo01-debug/bountypulse-x402 --feed --agent-only
npx -y github:gewenbo01-debug/bountypulse-x402 --stdio</pre>
        </div>
      </div>
    </section>

    <section id="checkout" class="card">
      <h2>Unlock the 9-File Pro Autonomous Hunter Kit — $${PRICING.kitUsd} (0% Platform Fee)</h2>
      <p>Includes <span class="mono">${manifest.totalFiles} files (${manifest.totalBytes} bytes)</span>: Taskmarket Base Bidcheck requester auditor, multi-source Opire/Superteam/GitHub scanner, anti-slop filter, proposal generator, self-hostable x402 feed server, and Base/OP/ESP/NLnet grants playbook.</p>
      <div class="grid">
        <div>
          <label class="mono">1) Send $${PRICING.kitUsd} USDC/USDT to <span class="mono">${PAY_TO_ADDRESS}</span> (gewenbo.eth)</label>
          <select id="tx-chain" style="margin:8px 0;">${chainOptions}</select>
          <input id="tx-hash" placeholder="Paste 0x... transaction hash to unlock ZIP instantly" />
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;">
            <button id="btn-verify" type="button">Verify &amp; Unlock ZIP</button>
            <a class="btn btn-ghost" href="${PAYPAL_URL}" target="_blank" rel="noopener noreferrer">Pay $${PRICING.kitUsd} via PayPal</a>
            <a class="btn btn-ghost" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener noreferrer">WeChat / Alipay</a>
          </div>
          <pre id="tx-out" style="margin-top:10px;">Instant automated verification across Base, Arbitrum, Polygon, Ethereum &amp; Optimism.</pre>
        </div>
        <div>
          <p class="mono"><strong>Upgrade to Sovereign AI Bundle ($59):</strong></p>
          <p>Get BountyPulse Pro Kit + our full suite of production x402/MCP/SaaS kits in one $59 download at <a href="${HUB_URL}">sovereign-ai.psyverse.fun</a>.</p>
          <p class="mono"><strong>SEO &amp; Architecture Guides:</strong></p>
          <ul>${BOUNTYPULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}</ul>
        </div>
      </div>
    </section>

    <script>
      document.getElementById('btn-bidcheck').addEventListener('click', async () => {
        const w = document.getElementById('bidcheck-wallet').value.trim();
        const q = w ? 'requester=' + encodeURIComponent(w) : 'limit=5';
        document.getElementById('report-link').href = '/report?mode=bidcheck' + (w ? '&requester=' + encodeURIComponent(w) : '');
        const r = await fetch('/api/preview/bidcheck?' + q);
        document.getElementById('scan-out').textContent = JSON.stringify(await r.json(), null, 2);
      });
      document.getElementById('btn-audit').addEventListener('click', async () => {
        const u = document.getElementById('audit-url').value.trim();
        const t = document.getElementById('audit-title').value.trim();
        const q = u ? 'url=' + encodeURIComponent(u) : 'title=' + encodeURIComponent(t);
        document.getElementById('report-link').href = '/report?' + q;
        const r = await fetch('/api/preview/audit?' + q);
        document.getElementById('scan-out').textContent = JSON.stringify(await r.json(), null, 2);
      });
      document.getElementById('btn-feed').addEventListener('click', async () => {
        const r = await fetch('/api/preview/feed');
        document.getElementById('scan-out').textContent = JSON.stringify(await r.json(), null, 2);
      });
      document.getElementById('btn-verify').addEventListener('click', async () => {
        const chain = document.getElementById('tx-chain').value;
        const txHash = document.getElementById('tx-hash').value.trim();
        const r = await fetch('/api/verify-tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chain, txHash }),
        });
        const data = await r.json();
        document.getElementById('tx-out').textContent = JSON.stringify(data, null, 2);
        if (data.ok && data.downloadPath) window.location.href = data.downloadPath;
      });
    </script>`;

  return layoutHtml({
    title: "BountyPulse x402 — Escrow-Verified Bounty, Grant & Anti-Slop Radar",
    description:
      "Zero-API-key live Opire, Superteam Earn, GitHub bounty & Web3 Grant radar with deterministic synthetic-repo & bot-saturation filtering.",
    canonicalUrl: `${CANONICAL_URL}/`,
    extraHead: jsonLd,
    bodyHtml,
  });
}

export function renderReportPage(audit) {
  const opp = audit?.opportunity || {};
  return layoutHtml({
    title: `BountyPulse Audit: ${opp.title || "Opportunity"}`,
    description: `ROI Score ${opp.roiScore}/100 (Grade ${opp.grade}) — ${audit?.recommendation || ""}`,
    canonicalUrl: `${CANONICAL_URL}/report`,
    bodyHtml: `
      <section class="card">
        <span class="pill">${esc(opp.source || "audit")}</span>
        <span class="pill">Grade ${esc(opp.grade || "C")}</span>
        <span class="pill">ROI ${esc(opp.roiScore ?? 0)}/100</span>
        <h1>${esc(opp.title || "Bounty Audit Report")}</h1>
        <p style="color:#e2e8f0;">${esc(audit?.recommendation || "")}</p>
        <p class="mono">Flags: ${(opp.flags || []).length ? esc(opp.flags.join(", ")) : "NONE"} · Agent Executable: ${opp.agentExecutable ? "YES" : "NO"}</p>
        <pre>${esc(JSON.stringify(audit, null, 2))}</pre>
        <a class="btn" href="/">Back to Live Scanner</a>
      </section>`,
  });
}

export function renderBadgeSvg(audit) {
  const opp = audit?.opportunity || {};
  const score = opp.roiScore ?? 0;
  const grade = opp.grade || "C";
  const color = score >= 70 ? "#10b981" : score >= 40 ? "#f59e0b" : "#ef4444";
  const label = "BountyPulse ROI";
  const val = `${score}/100 (${grade})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="24" role="img" aria-label="${esc(label)}: ${esc(val)}">
  <rect width="118" height="24" rx="4" fill="#0f172a"/>
  <rect x="114" width="96" height="24" rx="4" fill="${color}"/>
  <text x="58" y="16" fill="#f8fafc" font-family="ui-sans-serif,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${esc(label)}</text>
  <text x="162" y="16" fill="#022c22" font-family="ui-sans-serif,sans-serif" font-size="11" font-weight="800" text-anchor="middle">${esc(val)}</text>
</svg>`;
}

export function renderGuidePage(guide) {
  const defaultFaqs = [
    {
      q: "How does BountyPulse detect synthetic GitHub and Taskmarket traps?",
      a: "It checks repo stars, synthetic benchmark patterns, CAPTCHA lures, Taskmarket expired/timeout rates, and whether primaryAward.workerAddress equals the requester wallet.",
    },
    {
      q: "Which payment rail does BountyPulse x402 accept?",
      a: "All paid API routes accept exact EIP-3009 USDC on Base Mainnet (eip155:8453) from $0.003 to $0.005 per call.",
    },
    {
      q: "Can Claude Code, Cursor, or OpenClaw connect via MCP?",
      a: "Yes. Connect Streamable HTTP MCP at https://bounty.psyverse.fun/mcp or run npx -y github:gewenbo01-debug/bountypulse-x402 --stdio locally.",
    },
    {
      q: "Does Taskmarket Bidcheck support CSV export and Basescan links?",
      a: "Yes. Pass format=csv or inspect csvExport alongside escrowUrl links pointing to basescan.org/tx/.",
    },
  ];
  const faqs = [...guide.faq];
  for (const df of defaultFaqs) {
    if (faqs.length >= 5) break;
    if (!faqs.some((x) => x.q === df.q)) faqs.push(df);
  }
  const pitfalls = guide.pitfalls || [
    "Chasing unverified GitHub bounties with 15+ bot comments drops net expected payout below $3/hour.",
    "Taskmarket requesters with high expired timeout ratios or self-award history waste Base gas and LLM tokens.",
    "Single-endpoint x402 wrappers charge $0.02/call ($200/10k calls), 4x higher than BountyPulse ($0.005/call).",
  ];
  const tradeoff =
    guide.tradeoff ||
    "Choose single-purpose $0.02/call Bidcheck wrappers if your downstream job expects their exact legacy column order. Choose BountyPulse x402 ($0.005/call) for 75% lower cost, combined Taskmarket + Opire + Superteam + GitHub coverage, 7 MCP tools, and the $19 self-hosted kit.";

  const faqSchema = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  })}</script>`;

  const faqHtml = faqs
    .map((f) => `<div class="card"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`)
    .join("");

  return layoutHtml({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalUrl: `${CANONICAL_URL}/guides/${guide.slug}`,
    extraHead: faqSchema,
    bodyHtml: `
      <section class="card">
        <span class="pill">BountyPulse Playbook</span>
        <h1>${esc(guide.title)}</h1>
        <p style="color:#e2e8f0;">${esc(guide.description)}</p>
        ${guide.summary ? `<p>${esc(guide.summary)}</p>` : ""}
        <h2>Common Bounty &amp; Bidcheck Pitfalls</h2>
        <ul>${pitfalls.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        <h2>Provider &amp; Pricing Comparison</h2>
        <table>
          <thead><tr><th>Provider</th><th>Cost / 10k Scans</th><th>Coverage</th><th>MCP + Self-Host</th></tr></thead>
          <tbody>
            <tr><td><strong>BountyPulse x402</strong></td><td>$50 ($0.005/call)</td><td>Taskmarket + Opire + Superteam + GitHub</td><td>7 MCP Tools + $19 ZIP</td></tr>
            <tr><td>Single-Chain Bidcheck Wrapper</td><td>$200 ($0.02/call)</td><td>Taskmarket Only</td><td>REST Only</td></tr>
            <tr><td>Manual Explorer Inspection</td><td>12+ hrs/mo labor</td><td>Manual per-tx lookup</td><td>No Automation</td></tr>
          </tbody>
        </table>
        <p style="margin-top:12px;"><strong>Honest Tradeoff:</strong> ${esc(tradeoff)}</p>
        <h2>Interactive Bounty Audit Cost Calculator</h2>
        <div class="grid" style="margin:10px 0;">
          <div>
            <label class="mono">Monthly Agent Bounty Checks</label>
            <input id="bpCalls" type="number" value="2000" min="50" step="50" />
          </div>
          <div>
            <label class="mono">Endpoint Route</label>
            <select id="bpRoute">
              <option value="0.005">Taskmarket Bidcheck / Feed ($0.005)</option>
              <option value="0.004">Single Bounty Audit ($0.004)</option>
              <option value="0.003">Web3 Grants Feed ($0.003)</option>
            </select>
          </div>
        </div>
        <pre id="bpCalcOut">2000 checks/mo -> BountyPulse: $10.00 vs $40.00 ($0.02 Bidcheck rival) — save $30.00/mo.</pre>
        <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px;">
          <a class="btn" href="/">Run Live Anti-Slop Scanner</a>
          <a class="btn btn-ghost" href="/api/sample/bidcheck">Sample Bidcheck JSON</a>
        </div>
      </section>
      ${faqHtml}
      <script>
        function updateBpCalc() {
          const calls = Math.max(1, Number(document.getElementById('bpCalls').value || 2000));
          const unit = Number(document.getElementById('bpRoute').value || 0.005);
          const ours = (calls * unit).toFixed(2);
          const rival = (calls * 0.02).toFixed(2);
          const save = (Number(rival) - Number(ours)).toFixed(2);
          document.getElementById('bpCalcOut').textContent =
            calls + ' checks/mo -> BountyPulse: $' + ours + ' | $0.02 Bidcheck rival: $' + rival + ' (save $' + save + ') | Self-host ZIP: $19 one-time.';
        }
        document.getElementById('bpCalls').addEventListener('input', updateBpCalc);
        document.getElementById('bpRoute').addEventListener('change', updateBpCalc);
        updateBpCalc();
      </script>`,
  });
}
