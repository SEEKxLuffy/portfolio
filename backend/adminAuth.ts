import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Express, Request } from "express";
import { HttpError, rateLimit, tokenDigest } from "./http";

const derive = promisify(scrypt);
const publicReads = new Set(["/test", "/ready", "/site", "/profile", "/projects", "/skills", "/education", "/experience", "/interests", "/certifications"]);

function readToken(request: Request) {
  return request.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
}

export function registerAdminAuth(app: Express, env = process.env, clock = Date.now) {
  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;
  const salt = randomBytes(32);
  const passwordDigest = adminPassword && adminPassword.length >= 12 && adminPassword.length <= 256
    ? scryptSync(adminPassword, salt, 32)
    : null;
  const sessions = new Map<string, number>();
  const loginLimit = rateLimit(15 * 60 * 1000, 15, 90);
  const duration = 8 * 60 * 60 * 1000;
  let sweepAt = 0;

  app.post("/api/admin/login", async (request, response) => {
    response.set("Cache-Control", "no-store");
    const now = clock();
    loginLimit(request, response, now);
    if (!adminEmail || !passwordDigest) throw new HttpError(503, "Admin sign-in is unavailable.");

    const { email, password } = request.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 256) {
      throw new HttpError(400, "Enter a valid email and password.");
    }
    const passwordMatches = timingSafeEqual((await derive(password, salt, 32)) as Buffer, passwordDigest);
    if (!passwordMatches || email.trim().toLowerCase() !== adminEmail) {
      throw new HttpError(401, "Invalid email or password.");
    }
    if (sweepAt <= now) {
      for (const [key, expiresAt] of sessions) if (expiresAt <= now) sessions.delete(key);
      sweepAt = now + 60_000;
    }
    if (sessions.size >= 128) sessions.delete(sessions.keys().next().value!);
    const token = randomBytes(32).toString("hex");
    const expiresAt = now + duration;
    sessions.set(tokenDigest(token), expiresAt);
    response.json({ token, expiresAt });
  });

  app.use("/api", (request, response, next) => {
    const path = request.path.toLowerCase().replace(/\/+$/, "");
    const readsPublicData = (request.method === "GET" || request.method === "HEAD") &&
      (publicReads.has(path) || /^\/media\/\d+\/file$/.test(path) || /^\/projects\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path));
    if (readsPublicData || (request.method === "POST" && path === "/messages")) return next();

    response.set("Cache-Control", "no-store");
    const token = readToken(request);
    const key = token && tokenDigest(token);
    if (!key || (sessions.get(key) ?? 0) <= clock()) {
      if (key) sessions.delete(key);
      throw new HttpError(401, "Admin sign-in is required.");
    }
    response.locals.sessionKey = key;
    next();
  });

  app.get("/api/admin/session", (_request, response) => { response.sendStatus(204); });
  app.delete("/api/admin/session", (_request, response) => {
    sessions.delete(response.locals.sessionKey);
    response.sendStatus(204);
  });
}
