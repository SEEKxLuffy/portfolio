<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import Navbar from "./components/Navbar.vue";
import Footer from "./components/Footer.vue";
import { usePageSeo } from "./seo";
const route = useRoute();
const publicPage = computed(() => route.path !== "/admin" && !route.path.startsWith("/admin/"));
usePageSeo(route);
</script>
<template>
  <div class="flex min-h-screen flex-col bg-portfolio-bg text-portfolio-text">
    <template v-if="publicPage">
      <a href="#main-content" class="skip-link fixed left-3 top-3 z-[60] -translate-y-24 rounded bg-white p-3 font-bold text-slate-950 focus:translate-y-0">Skip to content</a>
      <Navbar />
      <div class="public-nav-space h-20" aria-hidden="true"></div>
      <main id="main-content" tabindex="-1" class="min-w-0 grow"><RouterView /></main>
      <Footer />
    </template>
    <RouterView v-else />
  </div>
</template>
