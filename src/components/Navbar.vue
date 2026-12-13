<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useSiteContent } from "../siteContent";

const route = useRoute();
const { settings, profile } = useSiteContent();
const menuOpen = ref(false);
const toggle = ref<HTMLButtonElement | null>(null);
const links = [
  { label: "About", to: "/about" },
  { label: "Projects", to: "/projects" },
  { label: "Experience", to: "/experience" },
  { label: "Résumé", to: "/resume" },
  { label: "Contact", to: "/contact" },
];

watch(() => route.fullPath, () => { menuOpen.value = false; });

function closeMenu() {
  if (!menuOpen.value) return;
  menuOpen.value = false;
  toggle.value?.focus();
}
</script>

<template>
  <header class="portfolio-header fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6" @keydown.esc="closeMenu">
    <nav aria-label="Main navigation" class="mx-auto max-w-6xl rounded-xl border border-white/10 bg-slate-950">
      <div class="flex min-h-14 items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink to="/" aria-label="Home" class="flex min-h-11 min-w-0 items-center rounded text-lg font-bold" @click="menuOpen = false"><span class="truncate">{{ settings?.site_name || profile?.name || "Manish Tamang" }}</span></RouterLink>
        <div class="hidden shrink-0 items-center gap-1 md:flex">
          <RouterLink v-for="link in links" :key="link.to" :to="link.to" :aria-current="route.path === link.to || route.path.startsWith(link.to + '/') ? 'page' : undefined" class="public-nav-link rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white">{{ link.label }}</RouterLink>
        </div>
        <button ref="toggle" type="button" :aria-expanded="menuOpen" aria-controls="mobile-navigation" class="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-slate-200 hover:bg-white/10 md:hidden" @click="menuOpen = !menuOpen">{{ menuOpen ? "Close" : "Menu" }}</button>
      </div>
      <div id="mobile-navigation" v-show="menuOpen" class="grid max-h-[65dvh] gap-1 overflow-y-auto border-t border-white/10 p-3 md:hidden">
        <RouterLink v-for="link in links" :key="link.to" :to="link.to" :aria-current="route.path === link.to || route.path.startsWith(link.to + '/') ? 'page' : undefined" class="public-nav-link rounded-lg px-3 py-3 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white" @click="menuOpen = false">{{ link.label }}</RouterLink>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.public-nav-link[aria-current="page"] {
  background: rgb(59 130 246 / 15%);
  color: var(--color-blue-200);
}
</style>
