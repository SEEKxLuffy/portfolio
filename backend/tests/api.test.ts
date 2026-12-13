import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import type { AddressInfo } from "node:net";
import { createApp } from "../app";
import type { Database } from "../db";
import { assetType, type Storage } from "../storage";

const password = "fixture-password-only";
const env = { NODE_ENV: "production", ADMIN_EMAIL: "admin@example.test", ADMIN_PASSWORD: password, CORS_ORIGINS: "https://portfolio.example.test" };

function fixture() {
  const publicProject = { id: 1, title: "Published", slug: "published", published: true, featured: true, display_order: 0 };
  const draft = { id: 2, title: "Private draft", slug: "private-draft", published: false, featured: true, display_order: 0 };
  const queries: { sql: string; params: unknown[] }[] = [];
  const db: Database = {
    async query(sql, params = []) {
      queries.push({ sql, params });
      if (sql.includes("SELECT * FROM skills")) throw Object.assign(new Error("Fixture confidential diagnostic"), { code: "TEST_DB" });
      if (sql.startsWith("SELECT projects.")) {
        const visible = sql.includes("published = true");
        return { rows: sql.includes("slug = $1")
          ? [publicProject, draft].filter((item) => item.slug === params[0] && (!visible || item.published))
          : visible ? [publicProject] : [publicProject, draft] };
      }
      if (sql.startsWith("SELECT * FROM messages")) return { rows: [{ id: 1, message: "Private fixture text" }] };
      if (sql.startsWith("INSERT INTO messages")) return { rows: [{ id: 1 }] };
      if (sql.startsWith("UPDATE projects")) return { rows: [{ ...publicProject, title: params[0] }] };
      if (sql.startsWith("DELETE FROM projects")) return { rows: [{ id: 1 }] };
      if (sql.startsWith("SELECT storage_path, mime_type")) return { rows: params[0] === 1 && sql.includes("AND published = true") ? [{ storage_path: "media-test.png", mime_type: "image/png" }] : [] };
      return { rows: [] };
    },
  };
  const storage: Storage = {
    async save() { throw new Error("Storage must not receive an invalid upload."); },
    async remove() {},
    async sign() { return "https://storage.example.test/signed"; },
  };
  let now = 1_000_000;
  return { app: createApp(db, storage, env, () => now), queries, advance(ms: number) { now += ms; } };
}

async function serve(app: ReturnType<typeof createApp>, run: (base: string) => Promise<void>) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try { await run("http://127.0.0.1:" + (server.address() as AddressInfo).port); }
  finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}
const json = (method: string, body: unknown, token?: string) => ({
  method, body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
});
const login = (base: string, secret = password) => fetch(base + "/api/admin/login", json("POST", { email: env.ADMIN_EMAIL, password: secret }));
const bearer = (token: string) => ({ Authorization: "Bearer " + token });

test("server authenticates, prevents anonymous writes and private reads, and revokes sessions", async () => {
  const { app } = fixture();
  await serve(app, async (base) => {
    for (const path of ["/api/admin/projects", "/api/admin/settings", "/api/admin/media", "/api/admin/audit", "/api/messages", "/api/admin/session"]) {
      assert.equal((await fetch(base + path)).status, 401, path);
    }
    assert.equal((await fetch(base + "/api/projects/1", json("PUT", { title: "Blocked" }))).status, 401);
    assert.equal((await fetch(base + "/api/profile/1/image", { method: "DELETE" })).status, 401);
    assert.equal((await login(base, "wrong")).status, 401);
    const accepted = await login(base);
    assert.equal(accepted.status, 200);
    assert.equal(accepted.headers.get("cache-control"), "no-store");
    const { token } = await accepted.json();
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal((await fetch(base + "/api/admin/session", { headers: bearer(token) })).status, 204);
    assert.equal((await fetch(base + "/api/messages", { headers: bearer(token) })).status, 200);
    assert.equal((await fetch(base + "/api/projects/1", json("PUT", { title: "Updated", description: "Details" }, token))).status, 200);
    assert.equal((await fetch(base + "/api/projects/1", { method: "DELETE", headers: bearer(token) })).status, 200);
    assert.equal((await fetch(base + "/api/admin/session", { method: "DELETE", headers: bearer(token) })).status, 204);
    assert.equal((await fetch(base + "/api/messages", { headers: bearer(token) })).status, 401);
  });
});

test("sessions expire and the login window rejects excessive requests", async () => {
  const { app, advance } = fixture();
  await serve(app, async (base) => {
    const { token } = await (await login(base)).json();
    advance(8 * 60 * 60 * 1000);
    assert.equal((await fetch(base + "/api/admin/session", { headers: bearer(token) })).status, 401);
    for (let attempt = 0; attempt < 15; attempt++) assert.equal((await login(base, "wrong")).status, 401);
    const throttled = await login(base);
    assert.equal(throttled.status, 429);
    assert.ok(throttled.headers.has("retry-after"));
  });
});

test("the public list, case study and assets exclude drafts", async () => {
  await serve(fixture().app, async (base) => {
    assert.deepEqual((await (await fetch(base + "/api/projects")).json()).map((item: { slug: string }) => item.slug), ["published"]);
    assert.equal((await fetch(base + "/api/projects/private-draft")).status, 404);
    assert.equal((await fetch(base + "/api/projects/published")).status, 200);
    assert.equal((await fetch(base + "/api/media/2/file")).status, 404);
    assert.equal((await fetch(base + "/api/media/1/file", { redirect: "manual" })).status, 302);
    const { token } = await (await login(base)).json();
    assert.equal((await (await fetch(base + "/api/admin/projects", { headers: bearer(token) })).json()).length, 2);
  });
});

test("contact validation, honeypot, rate limit and write privacy", async () => {
  const { app, queries } = fixture();
  await serve(app, async (base) => {
    const post = (data: unknown) => fetch(base + "/api/messages", json("POST", data));
    assert.equal((await post({ name: "Test", email: "invalid", message: "Fixture" })).status, 400);
    assert.equal((await post({ website: "filled by a bot" })).status, 201);
    assert.equal(queries.length, 0);
    const received = await post({ name: "Fixture", email: "fixture@example.test", message: "Hello" });
    assert.equal(received.status, 201);
    assert.deepEqual(await received.json(), { message: "Message received." });
    assert.equal(queries.length, 1);
    assert.deepEqual(queries[0]?.params, ["Fixture", "fixture@example.test", null, "Hello"]);
    for (let attempt = 0; attempt < 2; attempt++) assert.equal((await post({})).status, 400);
    assert.equal((await post({})).status, 429);
  });
});

test("CORS, security headers, safe error handling and file validation", async () => {
  await serve(fixture().app, async (base) => {
    const denied = await fetch(base + "/api/test", { headers: { Origin: "https://invalid.example.test" } });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
    const permitted = await fetch(base + "/api/test", { headers: { Origin: env.CORS_ORIGINS } });
    assert.equal(permitted.headers.get("access-control-allow-origin"), env.CORS_ORIGINS);
    assert.equal(permitted.headers.get("x-content-type-options"), "nosniff");
    const failure = await fetch(base + "/api/skills");
    assert.equal(failure.status, 500);
    assert.doesNotMatch(await failure.text(), /confidential|TEST_DB/i);
    const { token } = await (await login(base)).json();
    const file = new FormData();
    file.set("label", "Invalid file");
    file.set("file", new Blob(["not an image"], { type: "image/png" }), "fixture.png");
    assert.equal((await fetch(base + "/api/admin/media", { method: "POST", headers: bearer(token), body: file })).status, 415);
    assert.throws(() => assetType({ buffer: Buffer.from("%PDF-1.7\n"), mimetype: "application/pdf" } as Express.Multer.File, true), /valid PDF/);
  });
});
