const productionOrigins = new Set([
  "https://portfolio-roan-xi-79.vercel.app",
  "https://tamangmanis.com.np",
  "https://www.tamangmanis.com.np",
]);

function parse(value: string | undefined, label: string) {
  if (!value || !URL.canParse(value)) throw new Error("Set a valid " + label + " for staging.");
  return new URL(value);
}

export function verifyStagingConfiguration(env: NodeJS.ProcessEnv) {
  if (env.PORTFOLIO_ENV && !["staging", "production"].includes(env.PORTFOLIO_ENV)) {
    throw new Error("PORTFOLIO_ENV must be staging or production.");
  }
  if (env.RENDER === "true" && !env.PORTFOLIO_ENV) {
    throw new Error("Set PORTFOLIO_ENV explicitly on Render.");
  }
  if (env.PORTFOLIO_ENV !== "staging") return;
  const ref = env.STAGING_SUPABASE_REF;
  const productionRef = env.PRODUCTION_SUPABASE_REF;
  if (!ref || !productionRef || !/^[a-z0-9]{20}$/.test(ref) || !/^[a-z0-9]{20}$/.test(productionRef) || ref === productionRef) {
    throw new Error("Staging requires a distinct Supabase project reference.");
  }
  const db = parse(env.DATABASE_URL, "database endpoint");
  const storage = parse(env.SUPABASE_URL, "Storage origin");
  const direct = db.hostname === "db." + ref + ".supabase.co";
  const pooler = db.hostname.endsWith(".pooler.supabase.com") && db.username.endsWith("." + ref);
  if ((!direct && !pooler) || storage.origin !== "https://" + ref + ".supabase.co") {
    throw new Error("Staging database and Storage must belong to the configured staging Supabase project.");
  }

  const frontend = parse(env.PUBLIC_SITE_URL, "public site origin");
  const allowed = (env.CORS_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (frontend.origin !== env.PUBLIC_SITE_URL || !allowed.includes(frontend.origin) ||
      allowed.some((value) => {
        const url = parse(value, "CORS origin");
        return url.protocol !== "https:" || url.origin !== value || productionOrigins.has(url.origin);
      }) || env.NODE_ENV !== "production") {
    throw new Error("Staging requires exact HTTPS frontend origins without production origins.");
  }
  if (!env.SUPABASE_SERVICE_ROLE_KEY || !env.ADMIN_EMAIL || (env.ADMIN_PASSWORD?.length ?? 0) < 12 || (env.ADMIN_PASSWORD?.length ?? 0) > 256) {
    throw new Error("Configure separate staging Storage and administrator credentials.");
  }
}
