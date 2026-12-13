<script setup lang="ts">
import { mediaUrl } from "../api";
import { externalUrl, tags, type Project } from "../portfolio";
import ProjectFlow from "./ProjectFlow.vue";

defineProps<{ project: Readonly<Project>; featured?: boolean }>();
</script>

<template>
  <article class="surface flex min-w-0 flex-col overflow-hidden">
    <img v-if="project.thumbnail_id" :src="mediaUrl(project.thumbnail_id)" :alt="project.thumbnail_alt || ''" width="640" height="360" loading="lazy" class="aspect-video w-full object-cover" />
    <div v-else-if="featured && project.case_study.flow?.length" class="p-4 pb-0">
      <ProjectFlow :steps="project.case_study.flow" />
    </div>
    <div class="flex grow flex-col p-5 sm:p-6">
      <p v-if="project.category || project.status" class="flex flex-wrap gap-x-3 text-sm font-semibold text-cyan-200">
        <span v-if="project.category">{{ project.category }}</span><span v-if="project.status" class="text-slate-300">{{ project.status }}</span>
      </p>
      <h3 class="mt-1 text-2xl font-semibold wrap-anywhere"><RouterLink :to="'/projects/' + project.slug" class="hover:text-blue-300">{{ project.title }}</RouterLink></h3>
      <p class="mt-3 grow leading-7 text-slate-300 wrap-anywhere">{{ project.description }}</p>
      <ul v-if="project.tech" aria-label="Technologies" class="mt-4 flex flex-wrap gap-2">
        <li v-for="technology in tags(project.tech)" :key="technology" class="tech-tag">{{ technology }}</li>
      </ul>
      <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
        <RouterLink :to="'/projects/' + project.slug" :aria-label="'Read the ' + project.title + ' case study'" class="text-action">Read case study <span aria-hidden="true">→</span></RouterLink>
        <a v-if="externalUrl(project.github)" :href="externalUrl(project.github)" target="_blank" rel="noopener noreferrer" class="text-action">GitHub</a>
        <a v-if="externalUrl(project.live)" :href="externalUrl(project.live)" target="_blank" rel="noopener noreferrer" class="text-action">Live demo</a>
      </div>
    </div>
  </article>
</template>
