import type { Express } from "express";
import { audit, fieldsOf, idOf, objectBody } from "./content";
import type { Database } from "./db";
import { HttpError, rateLimit } from "./http";

export function registerMessageRoutes(app: Express, db: Database, env: NodeJS.ProcessEnv, clock: () => number) {
  const limit = rateLimit(15 * 60 * 1000, 5, 80);
  const webhook = env.CONTACT_WEBHOOK_URL;
  const token = env.CONTACT_WEBHOOK_TOKEN;
  if (webhook && (!token || !URL.canParse(webhook) || new URL(webhook).protocol !== "https:")) {
    throw new Error("Contact notifications require an HTTPS webhook and token.");
  }

  app.post("/api/messages", async (request, response) => {
    limit(request, response, clock());
    const source = objectBody(request.body);
    if (source.website) return response.status(201).json({ message: "Message received." });
    const message = fieldsOf(source, { name: "title", email: "email", subject: "title", message: "text" }, ["name", "email", "message"]);
    if (String(message.message).length > 5000) throw new HttpError(400, "Limit your message to 5,000 characters.");
    const result = await db.query("INSERT INTO messages (name, email, subject, message) VALUES ($1, $2, $3, $4) RETURNING id", [message.name, message.email, message.subject ?? null, message.message]);
    if (webhook && token) {
      // The notification carries only an inbox ID. Contact details stay in PostgreSQL.
      void fetch(webhook, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(4000),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ event: "portfolio.contact.received", id: result.rows[0]?.id }),
      }).then((result) => { if (!result.ok) console.error("Contact notification failed", result.status); })
        .catch(() => console.error("Contact notification could not be sent."));
    }
    response.status(201).json({ message: "Message received." });
  });
  app.get("/api/messages", async (_request, response) => {
    response.json((await db.query("SELECT * FROM messages ORDER BY id DESC")).rows);
  });
  app.put("/api/messages/:id", async (request, response) => {
    const id = idOf(request.params.id);
    const data = fieldsOf(request.body, { is_read: "boolean", archived: "boolean" });
    if (data.is_read === undefined && data.archived === undefined) throw new HttpError(400, "Choose a message status.");
    const { rows } = await db.query("UPDATE messages SET is_read = coalesce($1::boolean, is_read), archived_at = CASE WHEN $2::boolean THEN coalesce(archived_at, now()) WHEN $2::boolean = false THEN NULL ELSE archived_at END WHERE id = $3 RETURNING *", [data.is_read ?? null, data.archived ?? null, id]);
    if (!rows.length) throw new HttpError(404, "Message not found.");
    await audit(db, "updated", "messages", id);
    response.json(rows[0]);
  });
  app.delete("/api/messages/:id", async (request, response) => {
    const id = idOf(request.params.id);
    const { rows } = await db.query("DELETE FROM messages WHERE id = $1 RETURNING id", [id]);
    if (!rows.length) throw new HttpError(404, "Message not found.");
    await audit(db, "deleted", "messages", id);
    response.json({ message: "Message deleted." });
  });
}
