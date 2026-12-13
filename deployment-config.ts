const productionSite = "https://portfolio-roan-xi-79.vercel.app";
const productionApi = "https://manish-portfolio-backend-g01w.onrender.com";
const productionHosts = new Set([productionSite, productionApi, "https://tamangmanis.com.np", "https://www.tamangmanis.com.np"]);

function stagingOrigin(value: string | undefined, name: string) {
  if (!value || !URL.canParse(value)) throw new Error("Staging requires " + name + ".");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value || productionHosts.has(url.origin)) {
    throw new Error(name + " must be a separate HTTPS origin in staging.");
  }
  return url.origin;
}

export function frontendDeployment(env: Record<string, string | undefined>, dev = false) {
  const staging = env.VERCEL_ENV === "preview" || env.VITE_DEPLOYMENT_ENV === "staging";
  if (staging) {
    const api = stagingOrigin(env.VITE_API_URL, "VITE_API_URL");
    const site = stagingOrigin(env.VITE_SITE_URL, "VITE_SITE_URL");
    if (api === site) throw new Error("Staging requires separate API and frontend origins.");
    return { api, site, staging };
  }
  const api = env.VITE_API_URL || (dev ? "http://localhost:3000" : productionApi);
  const site = new URL(env.VITE_SITE_URL || productionSite).origin;
  return { api, site, staging };
}
