import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../..", import.meta.url));
const chrome = process.env.PORTFOLIO_CHROME;
if (!chrome) throw new Error("Set PORTFOLIO_CHROME. See SETUP.md.");

const stageApi = "https://stage-api.example.test";
const frontend = "http://127.0.0.1:5187";
process.env.VERCEL_ENV = "preview";
process.env.VITE_SITE_URL = "https://stage.example.test";
process.env.VITE_API_URL = stageApi;

const vite = await createServer({ root, server: { host: "127.0.0.1", port: 5187, strictPort: true } });
let browser;
try {
  await vite.listen();
  const initialHtml = await (await fetch(frontend + "/contact")).text();
  assert.match(initialHtml, /<meta name="robots" content="noindex,nofollow"/);
  browser = await chromium.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  const unexpected = [];
  let identity = "production";
  let writes = 0;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === frontend) return route.continue();
    if (url.origin !== stageApi) {
      unexpected.push(url.origin);
      return route.abort();
    }
    const headers = {
      "Access-Control-Allow-Origin": frontend,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Expose-Headers": "X-Portfolio-Environment",
    };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (url.pathname === "/api/ready") {
      if (identity) headers["X-Portfolio-Environment"] = identity;
      return route.fulfill({ status: 200, headers, json: { status: "ready" } });
    }
    if (route.request().method() === "POST") {
      writes++;
      return route.fulfill({ status: 201, headers, json: { message: "Received" } });
    }
    return route.fulfill({ status: 200, headers, json: {
      profile: null, projects: [], skills: [], experience: [], education: [], interests: [], certifications: [], settings: null,
    } });
  });
  await page.goto(frontend + "/contact");
  await page.getByRole("heading", { name: "Contact", exact: true, level: 1 }).waitFor();
  assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
  assert.equal(await page.locator('link[rel="canonical"]').count(), 0);
  await page.getByLabel("Name", { exact: true }).fill("Staging fixture");
  await page.getByLabel("Email", { exact: true }).fill("staging@example.test");
  await page.getByLabel("Message", { exact: true }).fill("Only a synthetic fixture.");
  const send = page.getByRole("button", { name: "Send message", exact: true });
  await send.click();
  await page.getByText("Staging writes require a ready staging API.", { exact: true }).waitFor();
  assert.equal(writes, 0);
  identity = "";
  await send.click();
  await page.getByText("Staging writes require a ready staging API.", { exact: true }).waitFor();
  assert.equal(writes, 0);
  identity = "staging";
  await send.click();
  await page.getByText("Your message was received.", { exact: true }).waitFor();
  assert.equal(writes, 1);
  assert.deepEqual(unexpected, []);
  console.log("Staging browser: HTML and client noindex passed; production and legacy markers blocked writes; the mock staging marker permitted one synthetic write. No external requests were sent.");
} finally {
  await browser?.close();
  await vite.close();
}
