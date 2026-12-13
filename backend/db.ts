import { Pool } from "pg";

export interface Database {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export function createDatabase(env: NodeJS.ProcessEnv) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const url = new URL(env.DATABASE_URL);
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must use the PostgreSQL protocol.");
  }
  const tlsOff = env.DB_SSL_MODE === "disable";
  if (tlsOff && (env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
    throw new Error("Database TLS can only be disabled for a local development database.");
  }
  for (const key of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) url.searchParams.delete(key);
  const ca = env.DB_SSL_CA?.replace(/\\n/g, "\n").trim();
  const pool = new Pool({
    connectionString: url.href,
    ssl: tlsOff ? false : { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
    connectionTimeoutMillis: 8000,
    statement_timeout: 12000,
    max: 5,
  });
  pool.on("error", (error) => console.error("Idle database connection failed", error.name));
  return pool;
}
