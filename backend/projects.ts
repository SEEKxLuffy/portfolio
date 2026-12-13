import type { Express } from "express";
import type { Database } from "./db";
import { deleteRow, fieldsOf, idOf, objectBody, saveRow, valueOf } from "./content";
import { HttpError } from "./http";

const projectFields = {
  slug: "slug", title: "title", description: "text", tech: "text", github: "url", live: "url",
  category: "label", status: "status", duration: "label", role: "text",
  featured: "boolean", published: "boolean", display_order: "number", thumbnail_id: "number",
} as const;
const caseTextFields = {
  overview: "text", challenge: "text", solution: "text", implementation: "text",
  architecture: "text", technicalChallenges: "text", outcomes: "text", lessons: "text", requirements: "text",
} as const;
const projectColumns = ["id", ...Object.keys(projectFields), "case_study", "created_at", "updated_at"]
  .map((field) => "projects." + field).join(", ");
const projectQuery = "SELECT " + projectColumns + ", media.alt AS thumbnail_alt FROM projects LEFT JOIN media ON media.id = projects.thumbnail_id";

function arrayOf(value: unknown, size: number, label: string) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > size) throw new HttpError(400, "Invalid " + label + ".");
  return value as unknown[];
}

export function validateCaseStudy(input: unknown) {
  const source = objectBody(input);
  const contributions = arrayOf(source.contributions, 20, "contributions")
    .map((entry) => fieldsOf(entry, { title: "title", description: "text" }, ["title", "description"]));
  const flow = arrayOf(source.flow, 12, "workflow steps")
    .map((entry) => valueOf(entry, "short", "workflow step")).filter(Boolean);
  const gallery = arrayOf(source.gallery, 24, "gallery")
    .map((entry) => {
      const source = objectBody(entry);
      return { id: idOf(source.id), ...fieldsOf(entry, { alt: "short", caption: "short" }) };
    });
  return { ...fieldsOf(source, caseTextFields), contributions, flow, gallery };
}

export function listProjects(db: Database, publishedOnly = true) {
  return db.query(projectQuery + (publishedOnly ? " WHERE published = true" : "") +
    " ORDER BY featured DESC, display_order, projects.id DESC");
}

export function registerProjectRoutes(app: Express, db: Database) {
  app.get("/api/projects", async (_request, response) => {
    response.json((await listProjects(db)).rows);
  });
  app.get("/api/projects/:slug", async (request, response) => {
    const slug = valueOf(request.params.slug, "slug", "project slug");
    const result = await db.query(projectQuery + " WHERE slug = $1 AND published = true", [slug]);
    if (!result.rows[0]) throw new HttpError(404, "Project not found.");
    response.json(result.rows[0]);
  });
  app.get("/api/admin/projects", async (_request, response) => {
    response.json((await listProjects(db, false)).rows);
  });
  for (const method of ["post", "put"] as const) {
    app[method]("/api/projects" + (method === "put" ? "/:id" : ""), async (request, response) => {
      const source = objectBody(request.body);
      const data = fieldsOf(source, projectFields, ["title", "description"]);
      const id = method === "put" ? idOf(request.params.id) : undefined;
      if (!data.slug && id === undefined) throw new HttpError(400, "A unique project slug is required.");
      if (data.slug === null) delete data.slug;
      const caseStudy = source.case_study === undefined ? undefined : validateCaseStudy(source.case_study);
      const imageIds = [...new Set([data.thumbnail_id, ...(caseStudy?.gallery.map((item) => item.id) ?? [])].filter((id) => id != null))];
      if (imageIds.length) {
        const { rows } = await db.query("SELECT id FROM media WHERE id = ANY($1::integer[]) AND archived_at IS NULL AND mime_type LIKE 'image/%'", [imageIds]);
        if (rows.length !== imageIds.length) throw new HttpError(400, "Choose images from the active media library.");
      }
      if (caseStudy) data.case_study = JSON.stringify(caseStudy);
      response.status(id === undefined ? 201 : 200).json(await saveRow(db, "projects", data, id));
    });
  }
  app.delete("/api/projects/:id", async (request, response) => {
    await deleteRow(db, "projects", idOf(request.params.id));
    response.json({ message: "Project deleted." });
  });
}
