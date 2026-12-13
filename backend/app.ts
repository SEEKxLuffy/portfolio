import express from "express";
import { registerAdminAuth } from "./adminAuth";
import { registerContentRoutes } from "./content";
import type { Database } from "./db";
import { configureHttp, handleApiError } from "./http";
import { registerMessageRoutes } from "./messages";
import { registerProjectRoutes } from "./projects";
import { registerReadiness } from "./readiness";
import { registerSiteRoutes } from "./site";
import { registerSitemap } from "./sitemap";
import type { Storage } from "./storage";

export function createApp(db: Database, storage: Storage, env = process.env, clock = Date.now) {
  const app = express();
  configureHttp(app, env);
  registerAdminAuth(app, env, clock);
  app.get("/api/test", (_request, response) => { response.json({ message: "Backend API is working" }); });
  registerReadiness(app, db);
  registerProjectRoutes(app, db);
  registerContentRoutes(app, db);
  registerSiteRoutes(app, db, storage);
  registerMessageRoutes(app, db, env, clock);
  registerSitemap(app, db, env);
  app.use((_request, response) => { response.status(404).json({ message: "Endpoint not found." }); });
  app.use(handleApiError);
  return app;
}
