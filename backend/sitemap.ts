import type { Express } from "express";
import type { Database } from "./db";

const sections = ["/", "/about", "/projects", "/experience", "/resume", "/contact", "/skills", "/education", "/interests"];
const escapeXml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function registerSitemap(app: Express, db: Database, env: NodeJS.ProcessEnv) {
  const publicOrigin = new URL(env.PUBLIC_SITE_URL || "https://portfolio-roan-xi-79.vercel.app").origin;
  app.get("/sitemap.xml", async (_request, response) => {
    if (env.PORTFOLIO_ENV === "staging") return response.sendStatus(404);
    const { rows } = await db.query("SELECT slug FROM projects WHERE published = true ORDER BY display_order, id DESC");
    const locations = [...sections, ...rows.map((row) => "/projects/" + encodeURIComponent(String(row.slug)))];
    response.removeHeader("X-Robots-Tag");
    response.set("Cache-Control", "public, max-age=300");
    response.type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      locations.map((path) => "<url><loc>" + escapeXml(new URL(path, publicOrigin).href) + "</loc></url>").join("") + "</urlset>");
  });
}
