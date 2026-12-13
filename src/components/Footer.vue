<script setup lang="ts">
import { useSiteContent } from "../siteContent";
import { externalUrl } from "../portfolio";
const { profile, settings } = useSiteContent();
</script>
<template>
  <footer class="portfolio-footer border-t border-white/10 bg-slate-900/50">
    <div class="page-shell grid gap-7 py-9 sm:grid-cols-2">
      <div>
        <RouterLink to="/" class="text-lg font-semibold">{{ settings?.site_name || profile?.name || "Manish Tamang" }}</RouterLink>
        <p v-if="profile?.job_title" class="mt-1 text-slate-300">{{ profile.job_title }}</p>
        <p v-if="settings?.footer_text" class="mt-2 whitespace-pre-line text-sm text-slate-300">{{ settings.footer_text }}</p>
        <p v-if="profile?.availability" class="mt-2 text-sm text-cyan-200">{{ profile.availability }}</p>
      </div>
      <nav aria-label="Footer navigation" class="flex flex-wrap items-start gap-x-5 sm:justify-end">
        <RouterLink to="/projects" class="text-action">Projects</RouterLink><RouterLink to="/resume" class="text-action">Résumé</RouterLink>
        <RouterLink to="/contact" class="text-action">Contact</RouterLink>
        <a v-if="externalUrl(profile?.github)" :href="externalUrl(profile?.github)" class="text-action">GitHub</a>
        <a v-if="externalUrl(profile?.linkedin)" :href="externalUrl(profile?.linkedin)" class="text-action">LinkedIn</a>
        <a v-if="profile?.email" :href="'mailto:' + profile.email" class="text-action wrap-anywhere">{{ profile.email }}</a>
      </nav>
      <small class="text-slate-400">© {{ new Date().getFullYear() }} {{ profile?.name || "Manish Tamang" }}</small>
    </div>
  </footer>
</template>
