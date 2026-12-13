import cors from "cors";
import express, { type Express, type Request, type Response, type ErrorRequestHandler } from "express";
import multer from "multer";
import { createHash } from "node:crypto";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function configureHttp(app: Express, env: NodeJS.ProcessEnv) {
  const development = env.NODE_ENV !== "production";
  const origins = new Set((env.CORS_ORIGINS || "https://portfolio-roan-xi-79.vercel.app")
    .split(",").map((value) => value.trim()).filter(Boolean));
  if (development) {
    origins.add("http://localhost:5173");
    origins.add("http://127.0.0.1:5173");
  }

  const hops = Number(env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) throw new Error("Invalid TRUST_PROXY_HOPS");
  app.set("trust proxy", hops || false);
  app.disable("x-powered-by");
  app.use((_request, response, next) => {
    response.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      "X-Robots-Tag": "noindex",
      "X-Portfolio-Environment": env.PORTFOLIO_ENV === "staging" ? "staging" : "production",
    });
    if (!development) response.set("Strict-Transport-Security", "max-age=31536000");
    next();
  });
  app.use(cors({
    origin(origin, callback) {
      if (!origin || origins.has(origin)) return callback(null, true);
      callback(new HttpError(403, "Origin is not allowed."));
    },
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["X-Portfolio-Environment"],
    maxAge: 600,
  }));
  app.use(express.json({ limit: "128kb" }));
  app.use(express.urlencoded({ extended: false, limit: "32kb", parameterLimit: 30 }));
}

export const handleApiError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof HttpError) return response.status(error.status).json({ message: error.message });
  if (error instanceof multer.MulterError) {
    return response.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ message: "The upload exceeds the allowed limits." });
  }
  if (error?.type === "entity.parse.failed") return response.status(400).json({ message: "Invalid request body." });
  if (error?.type === "entity.too.large") return response.status(413).json({ message: "Request is too large." });
  if (error?.code === "23505") return response.status(409).json({ message: "A record already uses this identifier." });
  console.error("API request failed", typeof error?.code === "string" ? error.code : error?.name ?? "Error");
  response.status(500).json({ message: "The request could not be completed. Please try again." });
};

export function rateLimit(duration: number, perClient: number, total: number) {
  const clients = new Map<string, { count: number; until: number }>();
  let global = { count: 0, until: 0 };
  return (request: Request, response: Response, now = Date.now()) => {
    const key = request.ip || "unknown";
    if (global.until <= now) {
      global = { count: 0, until: now + duration };
      for (const [client, window] of clients) if (window.until <= now) clients.delete(client);
    }
    const previous = clients.get(key);
    const current = previous && previous.until > now ? previous : { count: 0, until: now + duration };
    if (current.count >= perClient || global.count >= total) {
      const until = current.count >= perClient ? current.until : global.until;
      response.set("Retry-After", String(Math.ceil((until - now) / 1000)));
      throw new HttpError(429, "Too many requests. Please try again later.");
    }
    current.count++;
    global.count++;
    clients.set(key, current);
  };
}

export function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
