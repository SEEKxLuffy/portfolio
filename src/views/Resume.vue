<script setup lang="ts">
import { mediaUrl } from "../api";
import { externalUrl } from "../portfolio";
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";
import ExperienceTimeline from "../components/ExperienceTimeline.vue";
import Qualifications from "../components/Qualifications.vue";

const { profile, settings, content } = useSiteContent();
function printResume() { window.print(); }
</script>

<template>
  <article class="resume page-shell max-w-4xl py-12">
    <header class="border-b border-white/15 pb-6">
      <h1 class="page-title">{{ profile?.name || "Résumé" }}</h1>
      <p v-if="profile?.job_title || profile?.location" class="mt-3 text-lg text-slate-300">{{ [profile.job_title, profile.location].filter(Boolean).join(" · ") }}</p>
      <div v-if="profile" class="mt-2 flex flex-wrap gap-x-5">
        <a v-if="profile.email" :href="'mailto:' + profile.email" class="text-action wrap-anywhere">{{ profile.email }}</a>
        <a v-if="externalUrl(profile.github)" :href="externalUrl(profile.github)" class="text-action">GitHub</a>
        <a v-if="externalUrl(profile.linkedin)" :href="externalUrl(profile.linkedin)" class="text-action">LinkedIn</a>
      </div>
      <div v-if="content" class="resume-print mt-4 flex flex-wrap gap-3">
        <a v-if="settings?.resume_id" :href="mediaUrl(settings.resume_id)" class="button-primary">Download résumé (PDF)</a>
        <button type="button" class="button-secondary" @click="printResume">Print or save as PDF</button>
      </div>
    </header>
    <div class="mt-6 space-y-7">
      <ContentStatus />
      <template v-if="content">
        <p v-if="profile?.introduction" class="whitespace-pre-line leading-7 text-slate-300">{{ profile.introduction }}</p>
        <section v-if="content.experience.length"><h2 class="section-title mb-4">Experience</h2><ExperienceTimeline :entries="content.experience" compact /></section>
        <section v-if="content.projects.length"><h2 class="section-title mb-3">Selected projects</h2><ul class="space-y-2"><li v-for="item in content.projects.slice(0, 4)" :key="item.id"><RouterLink :to="'/projects/' + item.slug" class="font-semibold text-blue-300 underline">{{ item.title }}</RouterLink><span class="text-slate-300"> · {{ item.description }}</span></li></ul></section>
        <section v-if="content.skills.length"><h2 class="section-title mb-3">Technical skills</h2><p class="text-slate-300">{{ content.skills.map((skill) => skill.name).join(", ") }}</p></section>
        <Qualifications :education="content.education" :certifications="content.certifications" />
      </template>
    </div>
  </article>
</template>
