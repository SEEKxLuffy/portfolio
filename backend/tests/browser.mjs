import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const qa = process.env.PORTFOLIO_QA_MODULES || join(root, "backend/node_modules");
if (!process.env.PORTFOLIO_CHROME) throw new Error("Set PORTFOLIO_CHROME. See SETUP.md.");
const output = resolve(process.env.PORTFOLIO_QA_OUTPUT || join(root, "node_modules/.cache/portfolio-qa"));
const { PGlite } = await import(pathToFileURL(join(qa, "@electric-sql/pglite/dist/index.js")).href);
const { chromium } = await import(pathToFileURL(join(qa, "playwright-core/index.mjs")).href);
const appModule = await import("../app.ts");
const { createApp } = appModule.default ?? appModule;
const db = new PGlite();
let api;
let vite;
let browser;
const checks = [];
try {
  await mkdir(output, { recursive: true });
  await db.exec(await readFile(join(root, "backend/tests/schema.fixture.sql"), "utf8"));
  for (const file of ["001_portfolio_cms.sql", "002_featured_case_studies.sql"]) {
    await db.exec(await readFile(join(root, "backend/migrations", file), "utf8"));
  }
  await db.query("UPDATE profile SET image = $1 WHERE id = 1", ["http://127.0.0.1:5173/images/IMG_2124.PNG"]);
  const storage = { async save() { throw new Error("Browser fixtures do not use external storage."); }, async remove() {}, async sign() { throw new Error("No external files."); } };
  api = createApp(db, storage, { NODE_ENV: "test", ADMIN_EMAIL: "admin@example.test", ADMIN_PASSWORD: "isolated-fixture-only-password" }).listen(0, "127.0.0.1");
  await once(api, "listening");
  process.env.VITE_API_URL = "http://127.0.0.1:" + api.address().port;
  vite = await createServer({ root, server: { host: "127.0.0.1", port: 5173, strictPort: true } });
  await vite.listen();
  const base = "http://127.0.0.1:5173";
  browser = await chromium.launch({ executablePath: process.env.PORTFOLIO_CHROME, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await context.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return origin === base || origin === process.env.VITE_API_URL ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const browserErrors = [];
  page.on("pageerror", (problem) => { browserErrors.push(problem.message); });

  await page.goto(base);
  await page.getByRole("heading", { name: "Selected work" }).waitFor();
  const featured = await page.locator("#selected-work h3").allTextContents();
  assert.deepEqual(featured, ["Palmora Resort", "VisionIT Trade"]);
  await page.waitForFunction(() => document.querySelector("main img")?.naturalWidth > 0);
  await page.screenshot({ path: join(output, "home-desktop.png"), fullPage: true, animations: "disabled" });
  checks.push("Home, database-driven featured ordering");

  await page.getByRole("link", { name: "Read the Palmora Resort case study" }).click();
  await page.waitForURL("**/projects/palmora-resort");
  await page.getByRole("heading", { name: "Palmora Resort", level: 1 }).waitFor();
  assert.match(await page.title(), /Palmora Resort/);
  assert.equal(await page.getByText("Check availability", { exact: true }).count(), 1);
  await page.screenshot({ path: join(output, "palmora-desktop.png"), fullPage: true, animations: "disabled" });
  await page.goto(base + "/projects/visionit-trade");
  await page.getByRole("heading", { name: "Employee workflows" }).waitFor();
  await page.goto(base + "/projects");
  await page.getByRole("heading", { name: "OtakuVault" }).waitFor();
  await page.getByLabel("Technology").selectOption("Vue 3");
  assert.equal(await page.getByRole("heading", { name: "Palmora Resort" }).count(), 0);
  checks.push("Project navigation, both case studies, document title and project filtering");

  const siteEndpoint = process.env.VITE_API_URL + "/api/site";
  await page.route(siteEndpoint, (route) => route.fulfill({ status: 503, json: { message: "Fixture outage" } }), { times: 1 });
  await page.goto(base + "/projects");
  await page.getByText("Portfolio content is temporarily unavailable. Please try again.").waitFor();
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await page.getByRole("heading", { name: "Palmora Resort" }).waitFor();
  await page.route(siteEndpoint, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...await response.json(), projects: [] } });
  }, { times: 1 });
  await page.goto(base + "/projects");
  await page.getByText("No projects have been published yet.").waitFor();
  checks.push("Public outage, retry and empty-state rendering");

  await page.goto(base + "/about");
  await page.getByText("Isolated portfolio fixture.", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "About Manish Tamang", exact: true, level: 1 }).waitFor();
  await page.screenshot({ path: join(output, "about-desktop.png"), fullPage: true, animations: "disabled" });
  await page.route(siteEndpoint, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...await response.json(), profile: null } });
  }, { times: 1 });
  await page.goto(base + "/about");
  await page.getByRole("heading", { name: "Education", exact: true }).waitFor();
  await page.getByRole("heading", { name: "About", exact: true, level: 1 }).waitFor();
  checks.push("About heading spacing with loaded and unavailable profiles");
  await page.goto(base + "/experience");
  await page.getByText("Fixture company", { exact: true }).waitFor();
  await page.goto(base + "/resume");
  await page.getByRole("button", { name: "Print or save as PDF" }).waitFor();
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.getByRole("navigation", { name: "Main navigation" }).isVisible(), false);
  await page.emulateMedia({ media: "screen" });
  checks.push("About, experience and print résumé");

  await page.goto(base + "/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  assert.equal(await page.locator("form").evaluate((form) => form.checkValidity()), false);
  await page.getByLabel("Name", { exact: true }).fill("Browser fixture");
  await page.getByLabel("Email", { exact: true }).fill("browser@example.test");
  await page.getByLabel("Message", { exact: true }).fill("Isolated browser test message");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByText("Your message was received.").waitFor();
  checks.push("Contact validation and isolated database submission");

  await page.goto(base + "/admin/projects");
  await page.waitForURL("**/admin/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("isolated-fixture-only-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { name: "Recent administrative activity" }).waitFor();
  await page.screenshot({ path: join(output, "admin-desktop.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("link", { name: "Manage projects" }).click();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Title", { exact: true }).fill("QA Browser Draft");
  await page.getByLabel("Short description").fill("Isolated CMS editor check.");
  await page.getByRole("button", { name: "Preview case study" }).click();
  await page.getByRole("heading", { name: "QA Browser Draft" }).waitFor();
  await page.getByRole("button", { name: "Back to editor" }).click();
  await page.getByRole("button", { name: "Save project" }).click();
  await page.getByRole("heading", { name: "QA Browser Draft" }).waitFor();
  const draft = (await db.query("SELECT slug, published FROM projects WHERE slug = 'qa-browser-draft'")).rows[0];
  assert.deepEqual(draft, { slug: "qa-browser-draft", published: false });
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Unsaved fixture");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  const discard = page.getByRole("dialog", { name: "Discard changes?" });
  await discard.waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await discard.evaluate((dialog) => dialog.contains(document.activeElement)), true);
  await page.keyboard.press("Escape");
  await discard.waitFor({ state: "hidden" });
  assert.match(page.url(), /\/admin\/projects$/);
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await discard.waitFor();
  await discard.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.match(page.url(), /\/admin\/projects$/);
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await discard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await page.waitForURL("**/admin");
  await page.goto(base + "/projects/qa-browser-draft");
  await page.getByRole("heading", { name: "Page not found" }).waitFor();
  assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
  checks.push("Admin guard, sign-in, dashboard, project editing, draft preview, unsaved-change warning and draft protection");

  const responsive = [];
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/projects", "/projects/palmora-resort", "/about", "/experience", "/resume", "/contact", "/admin/projects"]) {
      await page.goto(base + path);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      if (path !== "/admin/projects") await page.waitForFunction(() => !document.querySelector('[role="status"]')?.textContent?.includes("Loading portfolio"));
      else await page.getByRole("heading", { name: "QA Browser Draft" }).waitFor();
      const documentWidth = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
      assert.ok(documentWidth.content <= documentWidth.viewport + 1, path + " horizontally overflows at " + width + "px: " + JSON.stringify(documentWidth));
    }
    responsive.push(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.getByRole("heading", { name: "Selected work" }).waitFor();
  await page.screenshot({ path: join(output, "home-mobile.png"), fullPage: true, animations: "disabled" });
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Skip to content");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Close", exact: true }).getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("button", { name: "Menu", exact: true }).getAttribute("aria-expanded"), "false");
  assert.equal(await page.getByRole("button", { name: "Menu", exact: true }).evaluate((button) => button === document.activeElement), true);
  await page.goto(base + "/about");
  await page.getByRole("heading", { name: "About Manish Tamang", exact: true, level: 1 }).waitFor();
  await page.screenshot({ path: join(output, "about-mobile.png"), fullPage: true, animations: "disabled" });
  await page.goto(base + "/admin");
  await page.getByRole("heading", { name: "Recent administrative activity" }).waitFor();
  await page.screenshot({ path: join(output, "admin-mobile.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("link", { name: "Security", exact: true }).click();
  await page.getByRole("heading", { name: "Current session" }).waitFor();
  await page.getByRole("button", { name: "Sign out of this session" }).click();
  await page.waitForURL("**/admin/login");
  await page.goto(base + "/admin");
  await page.waitForURL("**/admin/login");
  checks.push("Seven viewport widths, keyboard skip link, mobile navigation and sign-out");

  const axe = await readFile(join(qa, "axe-core/axe.min.js"), "utf8");
  const accessibility = [];
    for (const path of ["/", "/about", "/projects/palmora-resort", "/resume", "/contact", "/admin/login"]) {
      await page.goto(base + path);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.waitForFunction(() => !document.querySelector('[role="status"]')?.textContent?.includes("Loading portfolio"));
      await page.addScriptTag({ content: axe });
      const results = await page.evaluate(async () => window.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
      const summarize = ({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target) });
      accessibility.push({
        path, passed: results.passes.length, incomplete: results.incomplete.length,
        incompleteChecks: results.incomplete.map(summarize), violations: results.violations.map(summarize),
      });
    }
  const contrast = [];
  async function measure(locator, name, state) {
    const values = await locator.evaluate((element) => {
      const style = getComputedStyle(element);
      function color(value) {
        const channels = value.match(/[\d.]+/g)?.map(Number);
        if (!channels || channels.length < 3) throw new Error("Unexpected rendered color: " + value);
        return [channels[0], channels[1], channels[2], channels[3] ?? 1];
      }
      function over(top, bottom) {
        return top.slice(0, 3).map((channel, i) => channel * top[3] + bottom[i] * (1 - top[3])).concat(1);
      }
      function background(start) {
        const layers = [];
        for (let node = start; node; node = node.parentElement) {
          const paint = color(getComputedStyle(node).backgroundColor);
          layers.push(paint);
          if (paint[3] === 1) break;
        }
        return layers.reverse().reduce((back, layer) => over(layer, back), [255, 255, 255, 1]);
      }
      function luminance(rgb) {
        return rgb.slice(0, 3).map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
      }
      function ratio(a, b) {
        const levels = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return Number(((levels[0] + 0.05) / (levels[1] + 0.05)).toFixed(2));
      }
      const bg = background(element);
      const focus = element.closest("a, textarea, button");
      const outline = focus && getComputedStyle(focus);
      const focusVisible = Boolean(focus?.matches(":focus-visible"));
      const placeholder = element.getAttribute("placeholder");
      return {
        foreground: style.color, background: bg.map((v) => Math.round(v * 100) / 100),
        textRatio: ratio(over(color(style.color), bg), bg),
        placeholder: placeholder ? ratio(over(color(getComputedStyle(element, "::placeholder").color), bg), bg) : null,
        focusVisible, outlineStyle: focusVisible ? outline?.outlineStyle : null,
        outlineWidth: focusVisible ? outline?.outlineWidth : null,
        outlineRatio: focusVisible && focus?.parentElement ? ratio(over(color(outline.outlineColor), background(focus.parentElement)), background(focus.parentElement)) : null,
      };
    });
    assert.ok(values.textRatio >= 4.5, name + " text contrast");
    if (values.placeholder !== null) assert.ok(values.placeholder >= 4.5, name + " placeholder contrast");
    if (state === "keyboard focus") {
      assert.ok(values.focusVisible && values.outlineStyle !== "none" && parseFloat(values.outlineWidth) >= 2);
      assert.ok(values.outlineRatio >= 3, name + " outline contrast");
    }
    contrast.push({ name, state, ...values });
  }
  async function keyboardFocus(locator) {
    await locator.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.equal(await locator.evaluate((element) => element === document.activeElement), true);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(base);
  await page.getByRole("heading", { name: "Selected work" }).waitFor();
  const actions = [
    page.getByRole("link", { name: "All projects" }),
    page.getByRole("link", { name: "Read the Palmora Resort case study" }),
    page.getByRole("link", { name: "Read the VisionIT Trade case study" }),
  ];
  for (const [index, link] of actions.entries()) {
    const arrow = link.locator('[aria-hidden="true"]');
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await measure(arrow, "Homepage arrow " + (index + 1), "default");
    await link.hover();
    await measure(arrow, "Homepage arrow " + (index + 1), "hover");
    await page.mouse.move(0, 0);
    await keyboardFocus(link);
    await measure(arrow, "Homepage arrow " + (index + 1), "keyboard focus");
  }
  await page.goto(base + "/contact");
  const message = page.getByRole("textbox", { name: "Message", exact: true });
  await measure(message, "Contact textarea", "default");
  await message.hover();
  await measure(message, "Contact textarea", "hover");
  await keyboardFocus(message);
  await page.keyboard.type("Contrast fixture");
  await measure(message, "Contact textarea", "keyboard focus");
  checks.push("Computed foreground, background, placeholder availability and keyboard focus contrast");
  await page.goto(base);
  await page.getByRole("heading", { name: "Selected work" }).waitFor();
  const timing = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    return { domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd), loadMs: Math.round(navigation.loadEventEnd), firstPaintMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0) };
  });
  const result = { checked: checks, responsiveWidths: responsive, accessibility, contrast, timing, browserErrors };
  await writeFile(join(output, "browser-results.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
  assert.deepEqual(browserErrors, []);
  assert.ok(accessibility.every((report) => report.violations.length === 0), "Review axe violations in browser-results.json.");
} finally {
  await browser?.close();
  await vite?.close();
  if (api) await new Promise((resolve) => api.close(resolve));
  await db.close();
}
