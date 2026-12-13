<script setup lang="ts">
import { signOutAdmin } from "../adminSession";
import { useRouter } from "vue-router";
const router = useRouter();
const emit = defineEmits<{ close: [] }>();
const groups = [
  { label: "Overview", links: [["Dashboard", "/admin"]] },
  { label: "Content", links: [["Profile", "/admin/profile"], ["Projects", "/admin/projects"], ["Skills", "/admin/skills"], ["Experience", "/admin/experience"], ["Education", "/admin/education"], ["Certifications", "/admin/certifications"], ["Interests", "/admin/interests"]] },
  { label: "Assets", links: [["Media library", "/admin/media"], ["Résumé", "/admin/resume"]] },
  { label: "Communication", links: [["Contact messages", "/admin/messages"]] },
  { label: "Configuration", links: [["Site settings", "/admin/settings"], ["SEO settings", "/admin/seo"], ["Security", "/admin/security"]] },
];
async function logout() {
  emit("close");
  await router.replace("/admin/login");
  if (router.currentRoute.value.name === "AdminLogin") await signOutAdmin();
}
</script>

<template>
  <div class="space-y-4 p-4">
    <nav aria-label="Admin navigation" class="space-y-4">
      <div v-for="group in groups" :key="group.label">
        <p class="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{{ group.label }}</p>
        <RouterLink v-for="[label, path] in group.links" :key="path" :to="path || '/admin'" class="admin-nav-link" exact-active-class="admin-nav-active" @click="emit('close')">{{ label }}</RouterLink>
      </div>
    </nav>
    <div class="flex flex-wrap gap-2 border-t border-white/10 pt-4"><RouterLink to="/" class="button-secondary" @click="emit('close')">Portfolio</RouterLink><button type="button" class="button-secondary" @click="logout">Sign out</button></div>
  </div>
</template>
