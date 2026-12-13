<script setup lang="ts">
import { computed } from "vue";
import { API_URL } from "../config";
import { externalUrl } from "../portfolio";
import { useSiteContent } from "../siteContent";
import FeaturedWork from "../components/FeaturedWork.vue";
import ContentStatus from "../components/ContentStatus.vue";

const { profile, projects, content, settings } = useSiteContent();
const featured = computed(() => settings.value?.show_featured === false ? [] : projects.value.filter((project) => project.featured));
const image = computed(() => {
  const value = profile.value?.image;
  return value && URL.canParse(value, API_URL) ? externalUrl(new URL(value, API_URL).href) : undefined;
});
</script>

<template>
  <div>
    <section class="border-b border-white/10">
      <div class="page-shell grid gap-8 py-12 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:py-20">
        <div class="min-w-0">
          <p v-if="profile?.job_title" class="font-semibold text-cyan-200">{{ profile.job_title }}</p>
          <h1 class="page-title mt-2 wrap-anywhere">{{ profile?.name || "Manish Tamang" }}</h1>
          <p v-if="profile?.introduction || profile?.bio" class="mt-4 max-w-2xl text-lg leading-8 text-slate-300 whitespace-pre-line">{{ profile.introduction || profile.bio }}</p>
          <div v-if="profile?.location || profile?.availability" class="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
            <span v-if="profile.location">{{ profile.location }}</span>
            <span v-if="profile.availability" class="text-cyan-200">{{ profile.availability }}</span>
          </div>
          <div class="mt-6 flex flex-wrap gap-3">
            <RouterLink :to="featured.length ? { path: '/', hash: '#selected-work' } : '/projects'" class="button-primary">View projects</RouterLink>
            <RouterLink to="/resume" class="button-secondary">View résumé</RouterLink>
          </div>
          <div class="mt-3 flex flex-wrap gap-x-5">
            <a v-if="externalUrl(profile?.github)" :href="externalUrl(profile?.github)" class="text-action" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a v-if="externalUrl(profile?.linkedin)" :href="externalUrl(profile?.linkedin)" class="text-action" target="_blank" rel="noopener noreferrer">LinkedIn</a>
          </div>
        </div>
        <img v-if="image" :src="image" :alt="profile?.name || 'Profile photo'" width="280" height="280" class="aspect-square w-32 rounded-2xl border border-white/15 object-cover sm:w-44 lg:w-64" fetchpriority="high" />
      </div>
    </section>
    <div v-if="!content" class="page-shell py-8"><ContentStatus /></div>
    <FeaturedWork :projects="featured" show-all-link />
    <div class="border-y border-white/10 bg-slate-900/55">
      <div class="page-shell grid gap-8 py-12 md:grid-cols-2">
        <section v-if="content?.experience[0]">
          <h2 class="section-title">Experience</h2>
          <p class="mt-3 font-semibold">{{ content.experience[0].job_title }} · {{ content.experience[0].company }}</p>
          <p v-if="content.experience[0].description" class="mt-2 line-clamp-3 leading-7 text-slate-300">{{ content.experience[0].description }}</p>
          <RouterLink to="/experience" class="text-action mt-2">View experience</RouterLink>
        </section>
        <section v-if="content?.skills.length">
          <h2 class="section-title">Technical expertise</h2>
          <ul class="mt-4 flex flex-wrap gap-2"><li v-for="skill in content.skills.slice(0, 8)" :key="skill.id" class="tech-tag">{{ skill.name }}</li></ul>
          <RouterLink to="/skills" class="text-action mt-2">View all skills</RouterLink>
        </section>
      </div>
    </div>
    <section class="page-shell grid items-start gap-5 py-12 md:grid-cols-[minmax(0,1fr)_auto]">
      <div><h2 class="section-title">About me</h2><p v-if="profile?.bio" class="mt-3 max-w-2xl line-clamp-3 leading-7 text-slate-300">{{ profile.bio }}</p></div>
      <div class="flex flex-wrap gap-3"><RouterLink to="/about" class="button-secondary">About me</RouterLink><RouterLink to="/contact" class="button-primary">Get in touch</RouterLink></div>
    </section>
  </div>
</template>
