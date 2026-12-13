<script setup lang="ts">
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";
import Qualifications from "../components/Qualifications.vue";
const { profile, content } = useSiteContent();
</script>

<template>
  <div class="page-shell max-w-4xl space-y-8 py-12 sm:py-16">
    <header>
      <h1 class="page-title">{{ profile?.name ? "About " + profile.name : "About" }}</h1>
      <p v-if="profile?.job_title || profile?.location" class="mt-3 text-lg font-semibold text-cyan-200">{{ [profile.job_title, profile.location].filter(Boolean).join(" · ") }}</p>
    </header>
    <ContentStatus />
    <div v-if="content" class="space-y-8">
      <section v-if="profile?.bio"><h2 class="section-title">Background</h2><p class="mt-3 whitespace-pre-line leading-8 text-slate-300">{{ profile.bio }}</p></section>
      <section v-if="profile?.career_objective"><h2 class="section-title">Career goals</h2><p class="mt-3 whitespace-pre-line leading-8 text-slate-300">{{ profile.career_objective }}</p></section>
      <section v-if="content.skills.length"><h2 class="section-title">Technical expertise</h2><ul class="mt-3 flex flex-wrap gap-2"><li v-for="skill in content.skills" :key="skill.id" class="tech-tag">{{ skill.name }}</li></ul></section>
      <Qualifications :education="content.education" :certifications="content.certifications" />
      <section v-if="content.interests.length"><h2 class="section-title">Interests</h2><ul class="mt-4 space-y-4"><li v-for="item in content.interests" :key="item.id"><h3 class="font-semibold">{{ item.name }}</h3><p v-if="item.description" class="mt-1 whitespace-pre-line text-slate-300">{{ item.description }}</p></li></ul></section>
    </div>
  </div>
</template>
