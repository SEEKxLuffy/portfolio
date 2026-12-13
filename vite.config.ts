import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { frontendDeployment } from "./deployment-config.ts";

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const deployment = frontendDeployment({ ...env, VERCEL_ENV: process.env.VERCEL_ENV }, command === "serve");
  return {
    define: {
      "import.meta.env.VITE_API_URL": JSON.stringify(deployment.api),
      "import.meta.env.VITE_SITE_URL": JSON.stringify(deployment.site),
      "import.meta.env.VITE_DEPLOYMENT_ENV": JSON.stringify(deployment.staging ? "staging" : "production"),
    },
    plugins: [
      vue(),
      tailwindcss(),
      {
        name: "portfolio-crawler-metadata",
        transformIndexHtml(html) {
          return html.replaceAll("__PUBLIC_SITE_ORIGIN__", deployment.site)
            .replace("__STAGING_ROBOTS__", deployment.staging ? '<meta name="robots" content="noindex,nofollow" />' : "");
        },
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "robots.txt",
            source: deployment.staging
              ? "User-agent: *\nAllow: /\n"
              : "User-agent: *\nAllow: /\nSitemap: " + deployment.site + "/sitemap.xml\n",
          });
        },
      },
    ],
  };
});
