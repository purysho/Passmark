// Passmark e2e: the built site in a real browser (gate G6, plus the browser half of G5).
//
// Zero project dependencies. Playwright is a test-only harness, pinned in tests/e2e/harness.json
// and installed by CI with --no-save; the toolkit itself still has no npm packages:
//
//   PW=$(node -p "require('./tests/e2e/harness.json').playwright")
//   npm install --no-save --package-lock=false "playwright@$PW"
//   npx playwright install --with-deps chromium
//   npm run test:e2e                       # add: -- --shots docs/assets   to refresh README screenshots
//
// public/ is served under /Passmark/ (a project-site subpath, exactly like GitHub Pages), so a
// root-absolute reference or a missing asset fails as a 404. Every test also fails on any console
// error, uncaught page error, failed request, HTTP >= 400, or request outside /Passmark/.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SITE_ROOT = resolve(fileURLToPath(new URL("../../public", import.meta.url)));
const PREFIX = "/Passmark/";
const HARNESS = JSON.parse(readFileSync(new URL("./harness.json", import.meta.url), "utf8"));
const VERSION = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
const DESKTOP = { width: 1280, height: 800 };
const LAB_IDS = ["R01", "R02", "R03", "R07", "R12", "R08", "R09", "R10", "R11", "R13", "R14", "R15"];
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
};

function startServer() {
  const server = createServer(async (req, res) => {
    const fail = (code, message) => { res.writeHead(code, { "content-type": "text/plain; charset=utf-8" }); res.end(message); };
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname === "/") { res.writeHead(302, { location: PREFIX }); return res.end(); }
      if (!url.pathname.startsWith(PREFIX)) return fail(404, `not under ${PREFIX}`);
      let rel = decodeURIComponent(url.pathname.slice(PREFIX.length));
      if (rel === "" || rel.endsWith("/")) rel += "index.html";
      const file = resolve(join(SITE_ROOT, normalize(rel)));
      if (file !== SITE_ROOT && !file.startsWith(SITE_ROOT + sep)) return fail(403, "outside public/");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
      res.end(body);
    } catch {
      fail(404, "not found");
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// Runs a test body against a fresh page, then fails it if the browser complained about anything.
function watch(page, origin) {
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console error: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
  page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()} (${r.failure()?.errorText || "?"})`));
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith("http")) return;
    const parsed = new URL(u);
    if (parsed.origin !== origin) errors.push(`external request: ${u}`);
    else if (!parsed.pathname.startsWith(PREFIX)) errors.push(`request outside ${PREFIX} (root-absolute reference?): ${u}`);
  });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  return errors;
}

const tests = [];
const test = (name, fn, options = {}) => tests.push({ name, fn, options });

/* ---------------- Home page ---------------- */

test("home: heading, 15 workflow cards, v" + VERSION + " status, FAQ, footer and relative links", async ({ page, base }) => {
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector("#services .service");
  assert((await page.title()).startsWith("Passmark - "), "title should come from content.js");
  assert((await page.locator("h1").innerText()).includes("Passmark does the"), "hero heading missing");
  assert((await page.locator("#services .service").count()) === 15, "expected 15 workflow cards");
  assert((await page.locator("#services .service h3").allInnerTexts()).some((t) => t.startsWith("R13 Feedback collector")), "R13 card missing");
  assert((await page.locator("#faq details").count()) >= 6, "FAQ items missing");
  assert((await page.locator("#footer .foot-name").innerText()).trim() === "Passmark", "footer brand missing");
  assert((await page.locator("#nav .nav-links a").count()) >= 4, "nav links missing");
  assert((await page.locator(".hero-art .art").count()) >= 3, "hero artwork missing");
  const text = await page.locator("body").innerText();
  for (const s of [`Passmark-v${VERSION}.zip`, `Release build v${VERSION}`, "docs/en/recovery.md", "docs/zh-CN/recovery.md", `Tag v${VERSION}`]) {
    assert(text.includes(s), `home copy missing: ${s}`);
  }
  const lowerText = text.toLowerCase();
  for (const s of ["download for windows", "download for macos", "download for linux"]) {
    assert(lowerText.includes(s), `home copy missing: ${s}`);
  }
  assert(!text.includes("v0.0.5.zip"), "stale release name on the home page");
  const DOWNLOAD = "https://github.com/purysho/Passmark/releases/latest/download/";
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  assert(hrefs.includes("lab.html") && hrefs.includes("lab-workflows.html"), "lab links missing");
  for (const asset of ["Passmark-Windows.zip", "Passmark-macOS.tar.gz", "Passmark-Linux.tar.gz"]) {
    assert(hrefs.includes(DOWNLOAD + asset), `one-click download link missing: ${asset}`);
  }
  for (const h of hrefs) {
    assert(h.startsWith("#") || h.startsWith(DOWNLOAD) || (!h.startsWith("/") && !/^[a-z]+:/i.test(h)), `non-relative link on the home page: ${h}`);
  }
});

test("home: hero CTA scrolls to the catalogue, primary CTA opens the lab, back link returns", async ({ page, base }) => {
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector("#services .service");
  await page.locator('#hero .actions a[href="#services"]').click();
  await page.waitForFunction(() => {
    const r = document.querySelector("#services").getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  }, null, { timeout: 4000 });
  await page.locator('#hero .actions a[href="lab.html"]').click();
  await page.waitForURL(/\/Passmark\/lab\.html$/);
  assert((await page.locator("h1").innerText()).includes("Passmark Lab"), "lab heading missing");
  await page.locator('a[href="index.html"]').first().click();
  await page.waitForURL(/\/Passmark\/index\.html$/);
  await page.waitForSelector("#services .service");
});

/* ---------------- R05 → R06 → R04 lab ---------------- */

test("lab: happy path flags bad rows, reports +10 percentage points and drafts only", async ({ page, base }) => {
  await page.goto(base + "lab.html", { waitUntil: "load" });
  assert((await page.locator("h1").innerText()).includes("R05 → R06 → R04"), "lab heading missing");
  assert(!(await page.locator("#out").innerText()).trim(), "results should be empty before running");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  const out = await page.locator("#out").innerText();
  assert(out.includes("R05 result: 3/5 valid, 2 row(s) flagged"), "R05 summary line changed");
  assert(out.includes('"code": "SCORE_OUT_OF_RANGE"') && out.includes('"code": "BLANK_ID"'), "R05 issue codes missing");
  assert(out.includes('"deltaPercentagePoints": 10'), "R06 delta should be 10 percentage points");
  assert(out.includes("+10 percentage points"), "R06 note missing");
  assert(!out.includes('"deltaPercentagePoints":-') && !out.includes('"deltaPercentagePoints": -'), "no negative delta expected here");
  assert(out.includes("R04 drafts (2) — NOT SENT"), "R04 should produce exactly 2 drafts, marked NOT SENT");
  assert(out.includes("SYN-099") && out.includes("not approved — excluded"), "unapproved observation must be listed as excluded");
  assert(!out.includes("Unreviewed inference"), "unapproved observation text must never appear in output");
  const csv = await page.locator("#csv").inputValue();
  assert(csv.includes("SYN-002,QUIZ-1,12,10"), "source CSV was mutated");
});

test("lab: zh-CN locale gives Simplified Chinese drafts and no English draft text", async ({ page, base }) => {
  await page.goto(base + "lab.html", { waitUntil: "load" });
  await page.locator("#locale").selectOption("zh-CN");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  const out = await page.locator("#out").innerText();
  assert(out.includes("尊敬的家长："), "zh-CN greeting missing");
  assert(out.includes("此致") && out.includes("班主任"), "zh-CN sign-off missing");
  assert(out.includes("百分点"), "zh-CN note missing");
  assert(!out.includes("Dear parent/carer,"), "English draft text leaked into the zh-CN run");
  assert(out.includes("R04 drafts (2)"), "draft count should not change with locale");
});

/* ---------------- Workflow lab ---------------- */

test("workflow lab: all 12 workflows run on their synthetic fixtures and return JSON", async ({ page, base }) => {
  await page.goto(base + "lab-workflows.html", { waitUntil: "load" });
  await page.waitForSelector("#fixture");
  for (const id of LAB_IDS) {
    await page.locator("#wf").selectOption(id);
    const fixture = JSON.parse(await page.locator("#fixture").inputValue());
    assert(fixture && typeof fixture === "object", `${id}: fixture did not load`);
    assert((await page.locator("#sensWrap").isVisible()) === (id === "R07"), `${id}: sensitive-notes checkbox visibility`);
    await page.locator("#run").click();
    await page.waitForSelector("#out h3");
    const heading = await page.locator("#out h3").first().innerText();
    assert(heading === `Result — ${id}`, `${id}: unexpected heading "${heading}"`);
    const raw = await page.locator("#out pre").first().innerText();
    const parsed = JSON.parse(raw);
    assert(parsed && typeof parsed === "object", `${id}: empty result`);
    const out = await page.locator("#out").innerText();
    assert(!/Malformed JSON|Failure:/.test(out), `${id}: error shown in output`);
  }
});

test("workflow lab: R13 rejects the tampered request and prints no raw message text", async ({ page, base }) => {
  await page.goto(base + "lab-workflows.html", { waitUntil: "load" });
  await page.locator("#wf").selectOption("R13");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  const result = JSON.parse(await page.locator("#out pre").first().innerText());
  assert(result.accepted === 1, `expected 1 accepted request, got ${result.accepted}`);
  assert(result.rejected.length === 2, `expected 2 rejected requests, got ${result.rejected.length}`);
  assert(result.rejected.some((r) => r.code === "UNAUTHENTICATED"), "tampered request must be UNAUTHENTICATED");
  assert(result.containsRawMessages === false, "containsRawMessages must be false");
  assert(result.aggregate.redactions >= 2, "email and phone should both be counted as redactions");
  const out = await page.locator("#out").innerText();
  for (const leak of ["parent@example.org", "07700 900123", "Fractions worksheet was clear", "Pupil A"]) {
    assert(!out.includes(leak), `raw message data leaked into the page: ${leak}`);
  }
});

test("workflow lab: R07 excludes sensitive notes by default and includes them only when explicitly authorised", async ({ page, base }) => {
  await page.goto(base + "lab-workflows.html", { waitUntil: "load" });
  await page.locator("#wf").selectOption("R07");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  const offJson = JSON.parse(await page.locator("#out pre").first().innerText());
  assert(offJson.sensitiveIncluded === false, "sensitive notes must be excluded by default");
  assert(offJson.sensitiveNotes.length === 0, "no sensitive note objects should be returned by default");
  assert(offJson.summary.excludedSensitiveNotes === 1, "the excluded note should still be counted");
  const off = await page.locator("#out").innerText();
  assert(!off.includes("reads with support"), "sensitive note content leaked without authorisation");
  await page.locator("#sens").check();
  await page.locator("#run").click();
  await page.waitForFunction(() => /"sensitiveIncluded": true/.test(document.querySelector("#out pre")?.textContent || ""));
  const onJson = JSON.parse(await page.locator("#out pre").first().innerText());
  assert(onJson.sensitiveIncluded === true, "explicit authorisation should include the note for the teacher");
  assert(onJson.sensitiveNotes.length === 1 && onJson.sensitiveNotes[0].note.includes("reads with support"), "authorised run should carry the note in the result");
  assert(onJson.copyOnly === true, "R07 must stay copy-only");
});

/* ---------------- Phone ---------------- */

test("phone (390 px): menu button toggles the navigation and the lab still runs", async ({ page, base }) => {
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector("#services .service");
  const toggle = page.locator(".menu-btn");
  assert(await toggle.isVisible(), "menu button should be visible on a narrow screen");
  assert((await toggle.getAttribute("aria-expanded")) === "false", "menu should start closed");
  await toggle.click();
  assert((await toggle.getAttribute("aria-expanded")) === "true", "menu should open");
  assert(await page.locator("#header").evaluate((h) => h.hasAttribute("data-open")), "header should carry data-open");
  await page.keyboard.press("Escape");
  assert((await toggle.getAttribute("aria-expanded")) === "false", "Escape should close the menu");
  const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(homeOverflow <= 2, `home page overflows horizontally by ${homeOverflow}px on a 390px screen`);
  await page.goto(base + "lab.html", { waitUntil: "load" });
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  assert((await page.locator("#out").innerText()).includes("R05 result:"), "lab should run on a phone viewport");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(overflow <= 2, `lab page overflows horizontally by ${overflow}px on a 390px screen`);
  await page.goto(base + "lab-workflows.html", { waitUntil: "load" });
  await page.locator("#wf").selectOption("R13");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  const labOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(labOverflow <= 2, `workflow lab overflows horizontally by ${labOverflow}px on a 390px screen`);
}, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/* ---------------- Runner ---------------- */

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function shot(page, dir, name, options = {}) {
  await mkdir(dir, { recursive: true });
  const file = join(dir, name);
  await page.screenshot({ path: file, type: "png", animations: "disabled", caret: "hide", ...options });
  return file;
}

const args = process.argv.slice(2);
const shotsAt = args.indexOf("--shots");
const SHOTS = shotsAt >= 0 ? (args[shotsAt + 1] && !args[shotsAt + 1].startsWith("--") ? args[shotsAt + 1] : "docs/assets") : null;

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("e2e needs the Playwright harness (test-only, not a project dependency):");
  console.error(`  npm install --no-save --package-lock=false playwright@${HARNESS.playwright}`);
  console.error("  npx playwright install --with-deps chromium");
  console.error("  npm run test:e2e");
  process.exit(2);
}

const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}${PREFIX}`;
const browser = await chromium.launch({ headless: true });
let passed = 0;
const failures = [];

for (const t of tests) {
  const context = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 1, locale: "en-GB", ...t.options });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = watch(page, new URL(base).origin);
  try {
    await t.fn({ page, base });
    if (errors.length) throw new Error(errors.slice(0, 3).join(" | "));
    await context.close();
    passed++;
    console.log(`  ✓ ${t.name}`);
  } catch (e) {
    failures.push({ name: t.name, message: String(e && e.message ? e.message : e).split("\n").slice(0, 4).join(" | ") });
    await context.close().catch(() => {});
    console.log(`  ✗ ${t.name}`);
  }
}

const shots = [];
if (SHOTS && failures.length === 0) {
  const context = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 1, locale: "en-GB" });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = watch(page, new URL(base).origin);
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector("#services .service");
  await page.evaluate(() => document.fonts && document.fonts.ready);
  shots.push(await shot(page, SHOTS, "site-home.png"));
  await page.goto(base + "lab.html", { waitUntil: "load" });
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  shots.push(await shot(page, SHOTS, "site-lab.png", { fullPage: true }));
  await page.goto(base + "lab-workflows.html", { waitUntil: "load" });
  await page.locator("#wf").selectOption("R13");
  await page.locator("#run").click();
  await page.waitForSelector("#out h3");
  await page.locator("#out").scrollIntoViewIfNeeded();
  shots.push(await shot(page, SHOTS, "site-workflows-lab.png"));
  await context.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const small = await phone.newPage();
  await small.goto(base, { waitUntil: "load" });
  await small.waitForSelector("#services .service");
  shots.push(await shot(small, SHOTS, "site-mobile.png"));
  await phone.close();
  if (errors.length) failures.push({ name: "screenshots", message: errors.slice(0, 3).join(" | ") });
}

await browser.close();
server.close();

if (failures.length) {
  console.error(`\ne2e: ${passed}/${tests.length} passed, ${failures.length} failed`);
  for (const f of failures) console.error(`  ✗ ${f.name}\n      ${f.message}`);
  process.exit(1);
}
console.log(`✓ e2e: ${passed}/${tests.length} passed (chromium headless, site served under /Passmark/, 1 phone + desktop viewports)`);
if (SHOTS) for (const f of shots) console.log(`  screenshot ${f} (${(await readFile(f)).length} bytes)`);
