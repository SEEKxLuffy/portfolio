<script setup lang="ts">
import type { Project } from "../portfolio";
import ProjectCard from "./ProjectCard.vue";
defineProps<{ projects: readonly Readonly<Project>[]; showAllLink?: boolean }>();
</script>

<template>
  <section v-if="projects.length" id="selected-work" aria-labelledby="selected-work-title" class="page-shell scroll-mt-28 py-12 sm:py-16">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h2 id="selected-work-title" class="section-title">Selected work</h2>
      <RouterLink v-if="showAllLink" to="/projects" class="text-action">All projects <span aria-hidden="true">→</span></RouterLink>
    </div>
    <div class="grid gap-5 md:grid-cols-2">
      <ProjectCard v-for="project in projects" :key="project.id" :project="project" featured />
    </div>
  </section>
</template>
