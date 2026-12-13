import type { Express } from "express";
import type { Database } from "./db";
import { audit, fieldsOf, idOf, listContent, profileFields, saveRow } from "./content";
import { HttpError } from "./http";
import { listProjects } from "./projects";
import { assetType, upload, type Storage } from "./storage";

const latestProfile = "SELECT id, " + Object.keys(profileFields).join(", ") +
  ", image, created_at, updated_at FROM profile ORDER BY id DESC LIMIT 1";
const settingsSql = "SELECT site_settings.*, media.created_at AS resume_updated_at FROM site_settings LEFT JOIN media ON media.id = resume_id WHERE site_settings.id = 1";
const settingsFields = {
  site_name: "label", footer_text: "text", show_featured: "boolean", seo_title: "label",
  seo_description: "short", social_image_id: "number", favicon_id: "number", resume_id: "number",
} as const;
const usageSql = `
  EXISTS (SELECT FROM projects WHERE (thumbnail_id = media.id OR case_study->'gallery' @> jsonb_build_array(jsonb_build_object('id', media.id))) %VISIBILITY%)
  OR EXISTS (SELECT FROM site_settings WHERE resume_id = media.id OR favicon_id = media.id OR social_image_id = media.id)`;

export function registerSiteRoutes(app: Express, db: Database, storage: Storage) {
  app.get("/api/profile", async (_request, response) => {
    response.json((await db.query(latestProfile)).rows[0] ?? null);
  });
  for (const method of ["post", "put"] as const) {
    app[method]("/api/profile" + (method === "put" ? "/:id" : ""), upload.single("image"), async (request, response) => {
      const data = fieldsOf(request.body, profileFields, ["name"]);
      let id: number | undefined;
      if (method === "put") id = idOf(request.params.id);
      else if ((await db.query(latestProfile)).rows.length) throw new HttpError(409, "Edit the existing profile.");
      if (request.file) {
        assetType(request.file);
        const asset = await storage.save(request.file, "profile");
        data.image = asset.url;
      }
      try {
        response.status(id === undefined ? 201 : 200).json(await saveRow(db, "profile", data, id));
      } catch (error) {
        if (typeof data.image === "string") await storage.remove(data.image).catch(() => {});
        throw error;
      }
    });
  }
  app.delete("/api/profile/:id/image", async (request, response) => {
    // Clear the active reference. Old files are retained for rollback and manual cleanup.
    response.json(await saveRow(db, "profile", { image: null }, idOf(request.params.id)));
  });

  app.get("/api/site", async (_request, response) => {
    const [profile, settings, projects, skills, experience, education, interests, certifications] = await Promise.all([
      db.query(latestProfile), db.query(settingsSql), listProjects(db), listContent(db, "skills"),
      listContent(db, "experience"), listContent(db, "education"), listContent(db, "interests"), listContent(db, "certifications"),
    ]);
    response.json({
      profile: profile.rows[0] ?? null, settings: settings.rows[0] ?? null,
      projects: projects.rows, skills, experience, education, interests, certifications,
    });
  });
  app.get("/api/admin/settings", async (_request, response) => {
    response.json((await db.query(settingsSql)).rows[0] ?? null);
  });
  app.put("/api/admin/settings", async (request, response) => {
    const data = fieldsOf(request.body, settingsFields);
    for (const field of ["social_image_id", "favicon_id", "resume_id"] as const) {
      if (data[field] == null) continue;
      const { rows } = await db.query("SELECT mime_type FROM media WHERE id = $1 AND archived_at IS NULL", [idOf(data[field])]);
      const mime = String(rows[0]?.mime_type ?? "");
      if (!(field === "resume_id" ? mime === "application/pdf" : mime.startsWith("image/"))) {
        throw new HttpError(400, "Choose a matching active file from the media library.");
      }
    }
    response.json(await saveRow(db, "site_settings", data, 1));
  });
  app.get("/api/admin/audit", async (_request, response) => {
    response.json((await db.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT 20")).rows);
  });

  app.get("/api/admin/media", async (_request, response) => {
    const usage = usageSql.replace("%VISIBILITY%", "");
    response.json((await db.query("SELECT id, label, alt, caption, byte_size, mime_type, created_at, (" + usage + ") AS referenced FROM media WHERE archived_at IS NULL ORDER BY id DESC")).rows);
  });
  app.post("/api/admin/media", upload.single("file"), async (request, response) => {
    if (!request.file) throw new HttpError(400, "Select a file to upload.");
    const purpose = request.body?.purpose === "resume" ? "resume" : "media";
    assetType(request.file, purpose === "resume");
    const fields = fieldsOf(request.body, { label: "title", alt: "short", caption: "short" }, ["label"]);
    const asset = await storage.save(request.file, purpose);
    let row;
    try {
      const result = await db.query("INSERT INTO media (storage_path, mime_type, byte_size, label, alt, caption) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, label, alt, caption, byte_size, mime_type, created_at", [asset.path, asset.mime, asset.size, fields.label, fields.alt ?? "", fields.caption ?? ""]);
      row = result.rows[0];
    } catch (error) {
      await storage.remove(asset.path).catch(() => {});
      throw error;
    }
    await audit(db, "uploaded", "media", row?.id);
    response.status(201).json(row);
  });
  app.put("/api/admin/media/:id", async (request, response) => {
    const id = idOf(request.params.id);
    const fields = fieldsOf(request.body, { label: "title", alt: "short", caption: "short" }, ["label"]);
    const { rows } = await db.query("UPDATE media SET label=$1, alt=$2, caption=$3 WHERE id=$4 AND archived_at IS NULL RETURNING id", [fields.label, fields.alt ?? "", fields.caption ?? "", id]);
    if (!rows.length) throw new HttpError(404, "File not found.");
    await audit(db, "updated", "media", id);
    response.sendStatus(204);
  });
  app.delete("/api/admin/media/:id", async (request, response) => {
    const id = idOf(request.params.id);
    const { rows } = await db.query("UPDATE media SET archived_at = now() WHERE id = $1 AND archived_at IS NULL AND NOT (" + usageSql.replace("%VISIBILITY%", "") + ") RETURNING id", [id]);
    if (!rows.length) throw new HttpError(409, "This file is in use or has already been archived.");
    await audit(db, "archived", "media", id);
    response.sendStatus(204);
  });
  app.get("/api/admin/media/:id/preview", async (request, response) => {
    const { rows } = await db.query("SELECT storage_path FROM media WHERE id = $1 AND archived_at IS NULL", [idOf(request.params.id)]);
    if (!rows[0]) throw new HttpError(404, "File not found.");
    response.json({ url: await storage.sign(String(rows[0].storage_path)) });
  });
  app.get("/api/media/:id/file", async (request, response) => {
    const { rows } = await db.query("SELECT storage_path, mime_type FROM media WHERE id = $1 AND (" + usageSql.replace("%VISIBILITY%", "AND published = true") + ")", [idOf(request.params.id)]);
    if (!rows[0]) throw new HttpError(404, "File not found.");
    response.set("Cache-Control", "no-store");
    response.redirect(302, await storage.sign(String(rows[0].storage_path), rows[0].mime_type === "application/pdf" ? "Manish-Tamang-Resume.pdf" : undefined));
  });
}
