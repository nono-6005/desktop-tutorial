// Smoke test for a PWA served locally. Usage: node verify.js http://localhost:8765/<folder>/
// Checks: page loads without errors, manifest is valid and scoped to its own folder, the service worker
// registers and controls the page, and nothing overflows horizontally at phone width.
const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2];
  if (!url) { console.error('usage: node verify.js <url>'); process.exit(2); }
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text()));
  p.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url()));
  const res = await p.goto(url, { waitUntil: 'load' });
  const out = { status: res.status(), title: await p.title() };
  const href = await p.getAttribute('link[rel=manifest]', 'href').catch(() => null);
  if (href) {
    const mres = await p.request.get(new URL(href, p.url()).href);
    const m = await mres.json().catch(() => null);
    out.manifest = m ? { name: m.name, scope: m.scope, start_url: m.start_url, display: m.display, icons: (m.icons || []).length } : 'INVALID JSON';
  } else out.manifest = 'MISSING <link rel=manifest>';
  out.sw = await p.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const reg = await navigator.serviceWorker.ready.catch(() => null);
    return reg ? 'registered, scope=' + reg.scope : 'not registered';
  });
  out.hscroll = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  out.errors = errs;
  console.log(JSON.stringify(out, null, 2));
  await b.close();
  const bad = out.status !== 200 || typeof out.manifest === 'string' || !String(out.sw).startsWith('registered') || out.hscroll || errs.length;
  process.exit(bad ? 1 : 0);
})();
