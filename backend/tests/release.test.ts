import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../app";
import { verifyStagingConfiguration } from "../deployment";
import type { Database } from "../db";
import type { Storage } from "../storage";
import { frontendDeployment } from "../../deployment-config";
import sitemap from "../../api/sitemap";

const storage: Storage = {
  async save() { throw new Error("Unused fixture storage."); },
  async remove() {},
  async sign() { throw new Error("Draft media must not be signed."); },
};
const schema = () => readFile(resolve(__dirname, "schema.fixture.sql"), "utf8");
const sql = (name: string) => readFile(resolve(__dirname, "../migrations", name + ".sql"), "utf8");
const first = "001_portfolio_cms";
const second = "002_featured_case_studies";

async function isolated(run: (db: PGlite) => Promise<void>) {
  const db = new PGlite();
  try {
    await db.exec(await schema());
    await run(db);
  } finally { await db.close(); }
}
async function http(db: Database, run: (get: (path: string, options?: RequestInit) => Promise<Response>) => Promise<void>, env: NodeJS.ProcessEnv = {}) {
  const server = createApp(db, storage, env).listen(0, "127.0.0.1");
  await once(server, "listening");
  try { await run((path, options) => fetch("http://127.0.0.1:" + (server.address() as AddressInfo).port + path, options)); }
  finally { await new Promise<void>((done) => { server.close(() => done()); }); }
}
async function checkReady(get: (path: string) => Promise<Response>, expected: number) {
  const result = await get("/api/ready");
  assert.equal(result.status, expected);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(await result.json(), { status: expected === 200 ? "ready" : "not_ready" });
}
test("readiness handles a disconnected database without exposing errors", async () => {
  let queries = 0;
  await http({ async query() { queries++; throw new Error("Private fixture diagnostic"); } }, async (get) => {
    assert.equal((await get("/api/test")).status, 200);
    assert.equal(queries, 0);
    await checkReady(get, 503);
    assert.equal(queries, 1);
  });
});
test("V2 rejects readiness on the legacy schema, after only 001, and with a missing required column", async () => {
  await isolated(async (db) => {
    await http(db, async (get) => {
      assert.equal((await get("/api/test")).status, 200);
      await checkReady(get, 503);
      assert.equal((await get("/api/site")).status, 500);
      await db.exec(await sql(first));
      await checkReady(get, 503);
      await db.exec(await sql(second));
      await checkReady(get, 200);
      await db.exec("ALTER TABLE public.projects DROP COLUMN duration");
      await checkReady(get, 503);
    });
  });
});
test("read-only preview reports ambiguous, duplicate and missing cases; import requires a reviewed ID", async () => {
  await isolated(async (db) => {
    await db.exec("INSERT INTO projects (title, description) VALUES ('Palmora Resort Operations', 'Existing alternate'), ('Palmora Resort', 'Duplicate title')");
    const preview = await db.exec(await sql("preview_project_import"));
    const plan = preview.find((item) => item.rows.some((row) => Object.hasOwn(row as object, "proposed_action")))?.rows as
      { target_slug: string; match_count: number; proposed_action: string }[];
    assert.match(plan.find((item) => item.target_slug === "palmora-resort")?.proposed_action || "", /^STOP/);
    assert.equal(plan.find((item) => item.target_slug === "visionit-trade")?.proposed_action, "INSERT");
    await db.exec(await sql(first));
    await assert.rejects(db.exec(await sql(second)), /Ambiguous project match/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query("SELECT id FROM projects WHERE slug = 'visionit-trade'")).rows.length, 0);
    await db.exec("CREATE TEMP TABLE portfolio_seed_resolution (slug text PRIMARY KEY, project_id integer UNIQUE); INSERT INTO portfolio_seed_resolution VALUES ('palmora-resort',1)");
    await db.exec(await sql(second));
    assert.deepEqual((await db.query("SELECT id, description FROM projects WHERE slug = 'palmora-resort'")).rows,
      [{ id: 1, description: "Existing public summary to preserve." }]);
    assert.equal((await db.query("SELECT id FROM projects WHERE slug = 'visionit-trade'")).rows.length, 1);
    await db.exec("DELETE FROM projects WHERE slug = 'visionit-trade'");
    await db.exec(await sql(second));
    assert.equal((await db.query("SELECT id FROM projects WHERE slug = 'visionit-trade'")).rows.length, 0);
  });
});
test("a single prefix-only match and an unrelated canonical slug both stop the import", async () => {
  await isolated(async (db) => {
    await db.exec(await sql(first));
    await db.exec("UPDATE projects SET title = 'Palmora Resort Operations' WHERE id = 1");
    await assert.rejects(db.exec(await sql(second)), /Ambiguous project match/);
    await db.exec("ROLLBACK");
    await db.exec("UPDATE projects SET slug = 'palmora-resort' WHERE title = 'OtakuVault'");
    await assert.rejects(db.exec(await sql(second)), /Canonical slug conflict/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query<{ title: string }>("SELECT title FROM projects WHERE slug = 'palmora-resort'")).rows[0]?.title, "OtakuVault");
    assert.equal((await db.query("SELECT version FROM portfolio_migrations WHERE version = $1", [second])).rows.length, 0);
  });
});
test("revoked legacy role cannot read or write migrated data; a V2 rollback retains draft and inbox protections", async () => {
  await isolated(async (db) => {
    await db.exec("CREATE ROLE portfolio_legacy LOGIN; GRANT USAGE ON SCHEMA public TO portfolio_legacy; GRANT SELECT, UPDATE ON projects, messages TO portfolio_legacy");
    await db.exec("SET ROLE portfolio_legacy");
    assert.ok((await db.query("SELECT * FROM projects ORDER BY id DESC")).rows.length > 0);
    await db.exec("RESET ROLE; ALTER ROLE portfolio_legacy NOLOGIN; REVOKE ALL ON projects, messages FROM portfolio_legacy; REVOKE USAGE ON SCHEMA public FROM portfolio_legacy");
    assert.deepEqual((await db.query("SELECT rolcanlogin FROM pg_roles WHERE rolname='portfolio_legacy'")).rows, [{ rolcanlogin: false }]);
    await db.exec(await sql(first));
    await db.exec(await sql(second));
    // Model the old projection against the migrated schema before exposing V2.
    await db.exec(`
      INSERT INTO media (storage_path, mime_type, byte_size, label)
      VALUES ('media-draft-fixture.png', 'image/png', 64, 'Draft test image');
      INSERT INTO projects (slug,title,description,published,thumbnail_id)
      VALUES ('private-fixture','Draft fixture','Private',false,1)
    `);
    assert.ok((await db.query<{ slug: string }>("SELECT * FROM projects ORDER BY id DESC")).rows.some((project) => project.slug === "private-fixture"));
    await assert.rejects(db.query("INSERT INTO projects (title, description) VALUES ('Legacy insert','No slug')"), /slug/);
    await db.exec("SET ROLE portfolio_legacy");
    try {
      await assert.rejects(db.query("SELECT * FROM public.projects"), /permission denied/);
      await assert.rejects(db.query("SELECT * FROM public.messages"), /permission denied/);
      await assert.rejects(db.query("UPDATE public.projects SET title = 'Denied'"), /permission denied/);
    } finally { await db.exec("RESET ROLE"); }
    // Both V2 instances run with a dedicated, non-owner role against the migrated database.
    await db.exec(`
      CREATE ROLE portfolio_v2_runtime LOGIN;
      GRANT USAGE ON SCHEMA public TO portfolio_v2_runtime;
      GRANT SELECT ON profile, projects, skills, experience, education, interests, messages,
        certifications, media, site_settings, audit_log, portfolio_migrations TO portfolio_v2_runtime;
      CREATE POLICY runtime_projects ON projects FOR SELECT TO portfolio_v2_runtime USING (true);
      CREATE POLICY runtime_media ON media FOR SELECT TO portfolio_v2_runtime USING (true);
      CREATE POLICY runtime_settings ON site_settings FOR SELECT TO portfolio_v2_runtime USING (true);
      CREATE POLICY runtime_registry ON portfolio_migrations FOR SELECT TO portfolio_v2_runtime USING (true);
      SET ROLE portfolio_v2_runtime;
    `);
    try {
      const verifyVersion = () => http(db, async (get) => {
        await checkReady(get, 200);
        assert.equal((await get("/api/projects/palmora-resort")).status, 200);
        assert.equal((await get("/api/projects/private-fixture")).status, 404);
        assert.equal((await get("/api/media/1/file")).status, 404);
        assert.equal((await get("/api/messages")).status, 401);
        assert.equal((await get("/api/projects/1", { method: "PUT" })).status, 401);
      });
      await verifyVersion();
      await verifyVersion();
    } finally { await db.exec("RESET ROLE"); }
  });
});
test("staging frontends and backends fail closed on cross-environment configuration", async () => {
  assert.throws(() => frontendDeployment({ VERCEL_ENV: "preview" }), /requires VITE_API_URL/);
  assert.throws(() => frontendDeployment({ VERCEL_ENV: "preview", VITE_API_URL: "https://manish-portfolio-backend-g01w.onrender.com" }), /separate HTTPS origin/);
  assert.deepEqual(frontendDeployment({
    VERCEL_ENV: "preview", VITE_API_URL: "https://stage-api.example.test", VITE_SITE_URL: "https://stage.example.test",
  }), { api: "https://stage-api.example.test", site: "https://stage.example.test", staging: true });
  const ref = "abcdefghijklmnopqrst";
  const env = {
    PORTFOLIO_ENV: "staging", NODE_ENV: "production", STAGING_SUPABASE_REF: ref,
    PRODUCTION_SUPABASE_REF: "uvwxyzabcdefghijklmn",
    DATABASE_URL: "postgresql://fixture@db." + ref + ".supabase.co/postgres",
    SUPABASE_URL: "https://" + ref + ".supabase.co", SUPABASE_SERVICE_ROLE_KEY: "nonsecret-fixture",
    ADMIN_EMAIL: "fixture@example.test", ADMIN_PASSWORD: "nonsecret-fixture-only",
    PUBLIC_SITE_URL: "https://stage.example.test", CORS_ORIGINS: "https://stage.example.test",
  };
  assert.doesNotThrow(() => verifyStagingConfiguration(env));
  assert.throws(() => verifyStagingConfiguration({ RENDER: "true" }), /explicitly/);
  assert.throws(() => verifyStagingConfiguration({ ...env, PRODUCTION_SUPABASE_REF: undefined }), /distinct/);
  assert.throws(() => verifyStagingConfiguration({ ...env, PRODUCTION_SUPABASE_REF: ref }), /distinct/);
  assert.throws(() => verifyStagingConfiguration({ ...env, DATABASE_URL: "postgresql://prod.fixture@aws.pooler.supabase.com/postgres" }), /configured staging Supabase project/);
  assert.throws(() => verifyStagingConfiguration({ ...env, SUPABASE_URL: "https://different.supabase.co" }), /configured staging Supabase project/);
  let queries = 0;
  await http({ async query() { queries++; return { rows: [{ ready: true }] }; } }, async (get) => {
    const ready = await get("/api/ready", { headers: { Origin: env.PUBLIC_SITE_URL } });
    assert.equal(ready.headers.get("X-Portfolio-Environment"), "staging");
    assert.equal(ready.headers.get("Access-Control-Expose-Headers"), "X-Portfolio-Environment");
    assert.equal((await get("/sitemap.xml")).status, 404);
    assert.equal(queries, 1);
  }, env);
  await http({ async query() { throw new Error("No writes should reach the production adapter."); } }, async (get) => {
    const result = await get("/api/messages", { method: "POST", headers: { Origin: env.PUBLIC_SITE_URL } });
    assert.equal(result.status, 403);
  }, { NODE_ENV: "production", CORS_ORIGINS: "https://prod.example.test" });
});

test("Vercel sitemap rejects missing configuration and suppresses staging without contacting an upstream", async () => {
  const keys = ["VERCEL_ENV", "VITE_DEPLOYMENT_ENV", "VITE_API_URL", "VITE_SITE_URL"] as const;
  const previous = keys.map((key) => process.env[key]);
  const server = createServer(sitemap).listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/sitemap.xml";
  try {
    for (const key of keys) delete process.env[key];
    assert.equal((await fetch(url)).status, 503);
    process.env.VERCEL_ENV = "preview";
    process.env.VITE_API_URL = "https://stage-api.example.test";
    process.env.VITE_SITE_URL = "https://stage.example.test";
    const result = await fetch(url);
    assert.equal(result.status, 404);
    assert.match(result.headers.get("X-Robots-Tag") || "", /noindex/);
  } finally {
    for (const [index, key] of keys.entries()) {
      const value = previous[index];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await new Promise<void>((done) => { server.close(() => done()); });
  }
});
