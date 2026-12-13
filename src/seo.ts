import { watchEffect } from "vue";
import type { RouteLocationNormalizedLoaded } from "vue-router";
import { mediaUrl } from "./api";
import { IS_STAGING, SITE_URL } from "./config";
import { externalUrl, siteDescription, siteTitle } from "./portfolio";
import { useSiteContent } from "./siteContent";

function meta(key: string, value: string, attribute: "name" | "property" = "name") {
  let element = document.head.querySelector<HTMLMetaElement>("meta[" + attribute + '="' + key + '"]');
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = value;
}
function link(rel: string, value: string | undefined) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="' + rel + '"]');
  if (!value) { element?.remove(); return; }
  if (!element) {
    element = document.createElement("link");
    element.rel = rel;
    document.head.append(element);
  }
  element.href = value;
}
export function usePageSeo(route: RouteLocationNormalizedLoaded) {
  const { projects, profile, settings, content } = useSiteContent();
  watchEffect(() => {
    if (!route.name || typeof document === "undefined") return;
    const name = settings.value?.site_name || profile.value?.name || "Manish Tamang";
    const project = route.name === "ProjectDetail" ? projects.value.find((item) => item.slug === route.params.slug) : undefined;
    const missing = route.name === "NotFound" || (route.name === "ProjectDetail" && !project);
    const title = route.name === "Home" ? settings.value?.seo_title ||
      (profile.value?.job_title ? name + " | " + profile.value.job_title : siteTitle)
      : (project?.title || (content.value && missing ? "Page not found" : route.meta.title) || name) + " | " + name;
    const description = project?.description || settings.value?.seo_description || profile.value?.introduction || siteDescription;
    const imageId = project?.thumbnail_id || settings.value?.social_image_id;
    const image = imageId ? mediaUrl(imageId) : new URL("/social-preview.png", SITE_URL).href;
    const hidden = IS_STAGING || Boolean(route.meta.private || missing);
    const canonical = hidden ? undefined : new URL(route.path, SITE_URL).href;
    document.title = title;
    meta("description", description);
    meta("robots", hidden ? "noindex,nofollow" : "index,follow");
    meta("og:title", title, "property");
    meta("og:description", description, "property");
    meta("og:image", image, "property");
    meta("og:image:alt", project?.thumbnail_alt || title, "property");
    meta("og:url", canonical || "", "property");
    link("canonical", canonical);
    link("icon", settings.value?.favicon_id ? mediaUrl(settings.value.favicon_id) : "/manish-icon.png");
    document.getElementById("portfolio-structured-data")?.remove();
    if (hidden || !canonical || (!profile.value && !project)) return;
    const schema = document.createElement("script");
    schema.id = "portfolio-structured-data";
    schema.type = "application/ld+json";
    schema.textContent = JSON.stringify(project
      ? { "@context": "https://schema.org", "@type": "CreativeWork", name: project.title, description, url: canonical, image }
      : { "@context": "https://schema.org", "@type": "Person", name: profile.value?.name, jobTitle: profile.value?.job_title, url: SITE_URL, sameAs: [externalUrl(profile.value?.github), externalUrl(profile.value?.linkedin)].filter(Boolean) });
    document.head.append(schema);
  });
}
