import { computed, readonly, ref, shallowReadonly } from "vue";
import { apiJson } from "./api";
import { publishedProjects, type SiteContent } from "./portfolio";

const content = ref<SiteContent | null>(null);
const pending = ref(false);
const error = ref("");
let request: Promise<void> | undefined;
let active: AbortController | undefined;
let lastSuccess = 0;

export function invalidateSite() {
  active?.abort();
  active = undefined;
  request = undefined;
  pending.value = false;
  error.value = "";
  lastSuccess = 0;
  content.value = null;
}

export function loadSite(force = false): Promise<void> {
  if (request) return request;
  if (!force && lastSuccess && Date.now() - lastSuccess < 60000) return Promise.resolve();
  pending.value = true;
  error.value = "";
  const controller = new AbortController();
  active = controller;
  const timeout = setTimeout(() => controller.abort(), 90000);
  request = apiJson<SiteContent>("/api/site", { signal: controller.signal })
    .then((data) => {
      if (active !== controller) return;
      content.value = { ...data, projects: publishedProjects(data.projects) };
      lastSuccess = Date.now();
    })
    .catch(() => {
      if (active !== controller) return;
      error.value = "Portfolio content is temporarily unavailable. Please try again.";
    }).finally(() => {
      clearTimeout(timeout);
      if (active !== controller) return;
      active = undefined;
      pending.value = false;
      request = undefined;
    });
  return request;
}

export function useSiteContent() {
  return {
    content: shallowReadonly(content),
    pending: readonly(pending),
    error: readonly(error),
    projects: computed(() => content.value?.projects ?? []),
    profile: computed(() => content.value?.profile ?? null),
    settings: computed(() => content.value?.settings ?? null),
    retry: () => loadSite(true),
  };
}
