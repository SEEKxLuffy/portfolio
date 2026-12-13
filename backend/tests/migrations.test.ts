import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createApp } from "../app";
import type { Storage } from "../storage";

const migrations = ["001_portfolio_cms", "002_featured_case_studies"];

test("migrations preserve existing content and the CMS works with isolated PostgreSQL", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(resolve(__dirname, "schema.fixture.sql"), "utf8"));
    const apply = async () => {
      for (const name of migrations) await db.exec(await readFile(resolve(__dirname, "../migrations", name + ".sql"), "utf8"));
    };
    await apply();
    await apply();
    const palmora = (await db.query<{ id: number; description: string; case_study: { flow: string[] } }>("SELECT id, description, case_study FROM projects WHERE slug = 'palmora-resort'")).rows[0];
    assert.equal(palmora?.id, 1);
    assert.equal(palmora?.description, "Existing public summary to preserve.");
    assert.ok(palmora?.case_study.flow.length);
    assert.equal(Number((await db.query<{ total: string }>("SELECT count(*) AS total FROM projects")).rows[0]?.total), 4);
    const denied = await db.query("SELECT has_table_privilege('anon','public.messages','SELECT') AS read, has_table_privilege('authenticated','public.projects','UPDATE') AS write");
    assert.deepEqual(denied.rows[0], { read: false, write: false });

    const storage: Storage = {
      async save(file, purpose) { return { path: purpose + "-fixture.png", mime: file.mimetype, size: file.size, url: "" }; },
      async remove() {},
      async sign() { return "https://storage.example.test/signed"; },
    };
    const server = createApp(db, storage, { ADMIN_EMAIL: "admin@example.test", ADMIN_PASSWORD: "fixture-only-password" }).listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    try {
      const incoming = await fetch(base + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@example.test", password: "fixture-only-password" }) });
      assert.equal(incoming.status, 200);
      const { token } = await incoming.json();
      const send = (path: string, method: string, body: unknown) => fetch(base + path, { method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) });
      const form = new FormData();
      form.set("label", "QA fixture");
      form.set("file", new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64")], { type: "image/png" }), "fixture.png");
      const upload = await fetch(base + "/api/admin/media", { method: "POST", headers: { Authorization: "Bearer " + token }, body: form });
      assert.equal(upload.status, 201);
      const media = await upload.json();
      const payload = { slug: "qa-draft", title: "QA draft", description: "Only isolated data.", published: false, featured: true, display_order: 15, thumbnail_id: media.id, case_study: { flow: ["Prepare", "Verify"], gallery: [{ id: media.id, alt: "Fixture image" }] } };
      const created = await send("/api/projects", "POST", payload);
      assert.equal(created.status, 201);
      const draft = await created.json();
      assert.equal((await fetch(base + "/api/projects/qa-draft")).status, 404);
      assert.equal((await fetch(base + "/api/media/" + media.id + "/file")).status, 404);
      assert.equal((await fetch(base + "/api/admin/media/" + media.id, { method: "DELETE", headers: { Authorization: "Bearer " + token } })).status, 409);
      assert.equal((await send("/api/projects/" + draft.id, "PUT", { ...payload, published: true })).status, 200);
      const site = await (await fetch(base + "/api/site")).json();
      assert.deepEqual(site.projects.slice(0, 3).map((project: { slug: string }) => project.slug), ["palmora-resort", "visionit-trade", "qa-draft"]);
      assert.equal((await fetch(base + "/api/media/" + media.id + "/file", { redirect: "manual" })).status, 302);
      assert.match(await (await fetch(base + "/sitemap.xml")).text(), /\/projects\/qa-draft/);
      assert.equal((await send("/api/projects/" + draft.id, "PUT", { ...payload, published: false })).status, 200);
      assert.equal((await fetch(base + "/api/projects/qa-draft")).status, 404);
      assert.doesNotMatch(await (await fetch(base + "/sitemap.xml")).text(), /\/projects\/qa-draft/);
      const profile = new FormData();
      profile.set("name", "Manish Tamang");
      profile.set("availability", "Fixture availability");
      assert.equal((await fetch(base + "/api/profile/1", { method: "PUT", headers: { Authorization: "Bearer " + token }, body: profile })).status, 200);
      const updatedSite = await (await fetch(base + "/api/site")).json();
      assert.equal(updatedSite.profile.availability, "Fixture availability");
      assert.equal(updatedSite.profile.job_title, "Frontend Developer");
      assert.equal((await send("/api/admin/settings", "PUT", { seo_title: "Fixture SEO" })).status, 200);
      assert.equal((await send("/api/certifications", "POST", { name: "QA credential", issuer: "Fixture issuer" })).status, 201);
      assert.equal((await fetch(base + "/api/projects/" + draft.id, { method: "DELETE", headers: { Authorization: "Bearer " + token } })).status, 200);
      assert.equal((await fetch(base + "/api/admin/media/" + media.id, { method: "DELETE", headers: { Authorization: "Bearer " + token } })).status, 204);
      assert.equal((await fetch(base + "/api/projects/qa-draft")).status, 404);
      assert.equal((await send("/api/messages", "POST", { name: "Local", email: "local@example.test", message: "Local only." })).status, 201);
      assert.equal(Number((await db.query<{ total: string }>("SELECT count(*) AS total FROM messages")).rows[0]?.total), 2);
      assert.ok((await db.query("SELECT id FROM audit_log")).rows.length >= 5);
    } finally { await new Promise<void>((resolve) => server.close(() => resolve())); }

    await db.query("DELETE FROM projects WHERE slug = 'visionit-trade'");
    await apply();
    assert.deepEqual((await db.query("SELECT slug FROM projects WHERE slug = 'visionit-trade'")).rows, []);
  } finally { await db.close(); }
});
