import type { Express } from "express";
import type { Database } from "./db";

const versions = ["001_portfolio_cms", "002_featured_case_studies"];
// Check columns referenced by routes, including those on the legacy tables.
const schema = {
  profile: "id name job_title bio email location github linkedin image created_at updated_at introduction availability phone career_objective",
  projects: "id title description tech github live created_at slug category status duration role featured published display_order thumbnail_id case_study updated_at",
  skills: "id name category level display_order updated_at",
  experience: "id job_title company start_date end_date description employment_type location technologies achievements updated_at",
  education: "id degree institution start_year end_year description updated_at",
  interests: "id name description updated_at",
  messages: "id name email subject message is_read archived_at created_at",
  certifications: "id name issuer issue_date credential_url description display_order updated_at",
  media: "id storage_path mime_type byte_size label alt caption archived_at created_at",
  site_settings: "id site_name footer_text show_featured seo_title seo_description social_image_id favicon_id resume_id updated_at",
  audit_log: "id action entity record_id created_at",
  portfolio_migrations: "version applied_at",
};
const columns = Object.entries(schema).flatMap(([table, names]) =>
  names.split(" ").map((name) => table + "." + name));

export function registerReadiness(app: Express, db: Database) {
  app.get("/api/ready", async (_request, response) => {
    response.set("Cache-Control", "no-store");
    try {
      const { rows } = await db.query(`
        SELECT (
          (SELECT count(DISTINCT version) FROM public.portfolio_migrations WHERE version = ANY($1::text[])) = cardinality($1::text[])
          AND NOT EXISTS (
            SELECT 1 FROM unnest($2::text[]) AS required(name)
            WHERE NOT EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name || '.' || column_name = required.name
            )
          )
          AND EXISTS (SELECT 1 FROM public.site_settings WHERE id = 1)
        ) AS ready
      `, [versions, columns]);
      if (rows[0]?.ready === true) return response.status(200).json({ status: "ready" });
    } catch {
      // Providers see only a generic result, even for missing tables or connection errors.
    }
    return response.status(503).json({ status: "not_ready" });
  });
}
