import type { IncomingMessage, ServerResponse } from "node:http";
import { frontendDeployment } from "../deployment-config.ts";

export default async function sitemap(request: IncomingMessage, response: ServerResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    response.statusCode = 405;
    return response.end();
  }

  try {
    if (!process.env.VITE_API_URL || !process.env.VITE_SITE_URL ||
        (!process.env.VERCEL_ENV && !process.env.VITE_DEPLOYMENT_ENV)) {
      throw new Error("Missing hosting configuration.");
    }
    const deployment = frontendDeployment(process.env);
    if (deployment.staging) {
      response.setHeader("X-Robots-Tag", "noindex, nofollow");
      response.statusCode = 404;
      return response.end();
    }
    const upstream = await fetch(new URL("/sitemap.xml", deployment.api), {
      method: request.method,
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (!upstream.ok || !upstream.headers.get("content-type")?.includes("xml") ||
        upstream.headers.get("X-Portfolio-Environment") !== "production") {
      throw new Error("Unexpected sitemap response.");
    }
    response.setHeader("Content-Type", "application/xml; charset=utf-8");
    response.setHeader("Cache-Control", "public, max-age=300");
    return response.end(request.method === "HEAD" ? undefined : await upstream.text());
  } catch {
    response.statusCode = 503;
    return response.end();
  }
}
