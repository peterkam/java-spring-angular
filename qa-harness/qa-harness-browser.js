#!/usr/bin/env node
'use strict';
// Browser gate for the actual packaged application behind the test-only origin proxy.
const puppeteer = require('puppeteer');
const assert = require('node:assert/strict');
const base = (process.argv[2] || 'http://localhost:9090').replace(/\/$/, '');
const delay = Number(process.argv[3] || 2000);
const evidence = { origin: base, states: {}, errors: [], csp: [], trustedKeys: [] };
let browser;

async function state(value, loadingDelayMs = 0) {
  const r = await fetch(`${base}/qa/state`, {method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({state:value, loadingDelayMs})});
  assert.equal(r.status, 200);
  assert.equal((await r.json()).state, value);
}
async function snapshot(page) {
  return page.evaluate(() => {
    const visible = selector => [...document.querySelectorAll(selector)].filter(e => e.getClientRects().length);
    const box = document.querySelector('[role="combobox"]');
    const label = box && (box.getAttribute('aria-label') || document.getElementById(box.getAttribute('aria-labelledby'))?.textContent);
    return {rows: visible('table tbody tr').map(row => row.innerText.trim()),
      loading: visible('.loading-state').map(e => e.innerText.trim()),
      empty: visible('.empty-state').map(e => e.innerText.trim()),
      error: visible('.error-title').map(e => e.innerText.trim()),
      retry: visible('button').filter(e => /Retry/i.test(e.innerText)).map(e => e.innerText.trim()),
      combobox: {label, expanded:box?.getAttribute('aria-expanded'),
        active:box?.getAttribute('aria-activedescendant'), text:box?.innerText.trim()}};
  });
}
async function ax(page) {
  const client = await page.createCDPSession();
  const {nodes} = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  return nodes.filter(n => !n.ignored && ['combobox','status','button','table','row'].includes(n.role?.value))
    .map(n => ({role:n.role.value, name:n.name?.value || ''}));
}
async function openPage() {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    window.__qaKeys = [];
    window.__qaCsp = [];
    document.addEventListener('keydown', e => {
      if (['ArrowDown','Enter'].includes(e.key)) window.__qaKeys.push({key:e.key, trusted:e.isTrusted});
    }, true);
    document.addEventListener('securitypolicyviolation', e => window.__qaCsp.push(e.violatedDirective));
  });
  page.on('console', m => {
    if (m.type() === 'error') {
      // Chromium logs the deliberately injected 503 as a failed resource.
      if (!/Failed to load resource: the server responded with a status of 503/.test(m.text()))
        evidence.errors.push(m.text());
    }
  });
  page.on('pageerror', e => evidence.errors.push(`pageerror: ${e.message}`));
  page.on('response', r => {
    if (r.url().includes('/api/v1/greetings') && r.status() === 503) evidence.states.injected503 = true;
  });
  await page.goto(`${base}/demo`, {waitUntil:'domcontentloaded'});
  return page;
}
async function waitRows(page, count) {
  await page.waitForFunction(count => document.querySelectorAll('table tbody tr').length === count, {timeout:15000}, count);
}
async function run() {
  assert(Number.isInteger(delay) && delay >= 1500 && delay <= 10000, 'delay must be 1500–10000 ms');
  browser = await puppeteer.launch({headless:true, args:['--no-sandbox']});
  // The actual production bundle and security header must be forwarded, not regenerated.
  const [prod, proxied] = await Promise.all([fetch(process.env.PROD_URL || 'http://localhost:9091/demo'), fetch(`${base}/demo`)]);
  assert.equal(prod.status, 200); assert.equal(proxied.status, 200);
  assert.equal(await proxied.text(), await prod.text(), 'SPA must be byte-identical to packaged JAR');
  assert.equal(proxied.headers.get('content-security-policy'), prod.headers.get('content-security-policy'), 'CSP must be forwarded');
  assert(proxied.headers.get('content-security-policy'), 'production CSP must exist');
  evidence.provenance = {spaEqual:true, csp:proxied.headers.get('content-security-policy')};

  await state('normal', delay);
  let page = await openPage();
  await page.waitForFunction(() => document.querySelector('.loading-state')?.getClientRects().length, {timeout:8000});
  evidence.states.loading = await snapshot(page);
  assert(evidence.states.loading.loading.some(s => s.includes('Loading greetings')), 'visible loading status');
  assert.equal(evidence.states.loading.rows.length, 0);
  await waitRows(page, 5);
  evidence.states.rows = await snapshot(page);
  evidence.states.rowsAX = await ax(page);
  assert.equal(evidence.states.rows.rows.length, 5);
  assert(evidence.states.rowsAX.some(n => n.role === 'combobox' && /Filter/.test(n.name)), 'named combobox in CDP AX tree');
  await page.close();

  await state('empty'); page = await openPage();
  await page.waitForSelector('.empty-state', {visible:true, timeout:10000});
  evidence.states.empty = await snapshot(page);
  evidence.states.emptyAX = await ax(page);
  assert.equal(evidence.states.empty.rows.length, 0);
  assert.match(evidence.states.empty.empty.join(' '), /No greetings found/);
  assert(evidence.states.emptyAX.some(n => n.role === 'status' && /No greetings found/.test(n.name)), 'empty status in AX tree');
  await page.close();

  await state('error-503'); page = await openPage();
  await page.waitForSelector('.error-actions button', {visible:true, timeout:10000});
  evidence.states.error = await snapshot(page);
  evidence.states.errorAX = await ax(page);
  assert.equal(evidence.states.injected503, true, 'browser saw injected HTTP 503');
  assert.match(evidence.states.error.error.join(' '), /Service Unavailable/);
  assert.equal(evidence.states.error.rows.length, 0);
  assert(evidence.states.error.retry.some(s => /Retry/.test(s)));
  assert(evidence.states.errorAX.some(n => n.role === 'button' && /Retry/.test(n.name)), 'Retry in AX tree');
  await state('normal');
  await page.click('.error-actions button');
  await waitRows(page, 5);
  await page.waitForFunction(() => !document.querySelector('.error-title'), {timeout:5000});
  evidence.states.retry = await snapshot(page);
  assert.equal(evidence.states.retry.rows.length, 5);
  assert.equal(evidence.states.retry.error.length, 0);
  await page.close();

  page = await openPage(); await waitRows(page, 5);
  const combo = await page.$('[role="combobox"]'); assert(combo, 'combobox exists');
  await combo.focus();
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'combobox');
  // Puppeteer keyboard uses CDP Input.dispatchKeyEvent, never JS dispatchEvent.
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector('[role="option"]', {visible:true});
  evidence.states.optionsAX = await ax(page);
  const options = await page.$$eval('[role="option"]', es => es.map(e => e.innerText.trim()));
  evidence.states.options = options;
  const target = options.findIndex(s => /^de\b/i.test(s));
  assert(target >= 0, `de option missing: ${options}`);
  // PrimeNG opens on first ArrowDown, then advances from the first option.
  for (let i=0; i<target; i++) await page.keyboard.press('ArrowDown');
  evidence.states.beforeEnter = await snapshot(page);
  await page.keyboard.press('Enter');
  await waitRows(page, 1);
  evidence.states.keyboard = await snapshot(page);
  evidence.trustedKeys = await page.evaluate(() => window.__qaKeys);
  assert(evidence.trustedKeys.some(k => k.key === 'ArrowDown' && k.trusted), 'trusted ArrowDown missing');
  assert(evidence.trustedKeys.some(k => k.key === 'Enter' && k.trusted), 'trusted Enter missing');
  assert.match(evidence.states.keyboard.rows[0], /\bde\b/);
  assert.match(evidence.states.keyboard.combobox.text, /\bde\b/i);
  evidence.csp = await page.evaluate(() => window.__qaCsp);
  await page.close();
  assert.deepEqual(evidence.csp, [], 'CSP violation event');
  assert.deepEqual(evidence.errors, [], 'browser console/page errors');
  console.log(JSON.stringify(evidence, null, 2));
  console.log('PASS: loading→rows, []→empty, 503→error, Retry→rows, trusted ArrowDown/Enter, AX, CSP');
}
run().catch(e => {console.error(JSON.stringify(evidence, null, 2)); console.error('FAIL:', e); process.exitCode = 1;})
  .finally(async () => {if (browser) await browser.close();});
