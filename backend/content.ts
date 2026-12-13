import type { Express, Request, Response } from "express";
import type { Database } from "./db";
import { HttpError } from "./http";

type Rule = "text" | "title" | "label" | "short" | "phone" | "year" | "status" | "level" | "url" | "email" | "date" | "number" | "boolean" | "slug";
type Fields = Record<string, Rule>;
export const profileFields = {
  name: "title", job_title: "title", bio: "text", introduction: "short", availability: "short",
  career_objective: "text", email: "email", location: "title", phone: "phone", github: "url", linkedin: "url",
} satisfies Fields;

export const listSchemas = {
  skills: { fields: { name: "title", category: "title", level: "level", display_order: "number" }, required: ["name"], order: "display_order, id DESC" },
  education: { fields: { degree: "title", institution: "title", start_year: "year", end_year: "year", description: "text" }, required: ["degree", "institution"], order: "id DESC" },
  experience: { fields: { job_title: "title", company: "title", start_date: "date", end_date: "date", description: "text", employment_type: "level", location: "title", technologies: "text", achievements: "text" }, required: ["job_title", "company"], order: "start_date DESC NULLS LAST, id DESC" },
  interests: { fields: { name: "title", description: "text" }, required: ["name"], order: "id DESC" },
  certifications: { fields: { name: "title", issuer: "title", issue_date: "date", credential_url: "url", description: "text", display_order: "number" }, required: ["name", "issuer"], order: "display_order, id DESC" },
} satisfies Record<string, { fields: Fields; required: string[]; order: string }>;

export function idOf(value: unknown) {
  if (!/^\d{1,10}$/.test(String(value)) || Number(value) < 1 || Number(value) > 2147483647) {
    throw new HttpError(400, "Invalid record ID.");
  }
  return Number(value);
}

export function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Use a valid request object.");
  return value as Record<string, unknown>;
}

export function valueOf(value: unknown, rule: Rule, label: string) {
  const invalid = () => new HttpError(400, "Invalid " + label.replaceAll("_", " ") + ".");
  if (rule === "boolean") {
    if (typeof value !== "boolean") throw invalid();
    return value;
  }
  if (rule === "number") {
    if (value === "" || value == null) return null;
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 2147483647) throw invalid();
    return value;
  }
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw invalid();
  const text = value.trim();
  if (!text) return null;
  const max = { text: 12000, title: 255, label: 120, short: 320, phone: 50, year: 20, status: 40, level: 100, url: 500, email: 254, date: 10, slug: 100 }[rule];
  if (text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw invalid();
  if (rule === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw invalid();
  if (rule === "url") {
    if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) throw invalid();
    const url = new URL(text);
    if (url.username || url.password) throw invalid();
  }
  if (rule === "slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) throw invalid();
  if (rule === "date") {
    const parsed = new Date(text + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) throw invalid();
  }
  return text;
}

export function fieldsOf(input: unknown, schema: Fields, required: string[] = []) {
  const source = objectBody(input);
  const values: Record<string, unknown> = {};
  for (const [field, rule] of Object.entries(schema)) {
    if (Object.hasOwn(source, field)) values[field] = valueOf(source[field], rule, field);
  }
  for (const field of required) {
    if (!values[field]) throw new HttpError(400, field.replaceAll("_", " ") + " is required.");
  }
  return values;
}

export async function audit(db: Database, action: string, table: string, id: unknown) {
  await db.query("INSERT INTO audit_log (action, entity, record_id) VALUES ($1, $2, $3)", [action, table, String(id)]).catch(() => {
    console.error("An administrative audit event could not be recorded.");
  });
}

// Table and column names come from static route schemas. User data stays in parameters.
export async function saveRow(db: Database, table: string, values: Record<string, unknown>, id?: number) {
  const fields = Object.keys(values);
  if (!fields.length) throw new HttpError(400, "Provide at least one field.");
  const params = Object.values(values);
  const result = id === undefined
    ? await db.query("INSERT INTO " + table + " (" + fields.join(", ") + ") VALUES (" + fields.map((_, index) => "$" + (index + 1)).join(", ") + ") RETURNING *", params)
    : await db.query("UPDATE " + table + " SET " + fields.map((field, index) => field + " = $" + (index + 1)).join(", ") + ", updated_at = now() WHERE id = $" + (fields.length + 1) + " RETURNING *", [...params, id]);
  const row = result.rows[0];
  if (!row) throw new HttpError(404, "Record not found.");
  await audit(db, id === undefined ? "created" : "updated", table, row.id);
  return row;
}

export async function deleteRow(db: Database, table: string, id: number) {
  const result = await db.query("DELETE FROM " + table + " WHERE id = $1 RETURNING id", [id]);
  if (!result.rows.length) throw new HttpError(404, "Record not found.");
  await audit(db, "deleted", table, id);
}

export async function listContent(db: Database, table: keyof typeof listSchemas) {
  return (await db.query("SELECT * FROM " + table + " ORDER BY " + listSchemas[table].order)).rows;
}

export function registerContentRoutes(app: Express, db: Database) {
  for (const [table, schema] of Object.entries(listSchemas)) {
    const resource = "/api/" + table;
    app.get(resource, async (_request, response) => {
      response.json(await listContent(db, table as keyof typeof listSchemas));
    });
    const save = async (request: Request, response: Response) => {
      const data = fieldsOf(request.body, schema.fields, schema.required);
      if (typeof data.start_date === "string" && typeof data.end_date === "string" && data.end_date < data.start_date) {
        throw new HttpError(400, "The end date must be on or after the start date.");
      }
      const id = request.method === "PUT" ? idOf(request.params.id) : undefined;
      response.status(id === undefined ? 201 : 200).json(await saveRow(db, table, data, id));
    };
    app.post(resource, save);
    app.put(resource + "/:id", save);
    app.delete(resource + "/:id", async (request, response) => {
      await deleteRow(db, table, idOf(request.params.id));
      response.json({ message: "Record deleted." });
    });
  }
}
