<script setup lang="ts">
import { computed, ref } from "vue";
import { tags } from "../portfolio";
import { useSiteContent } from "../siteContent";
import FeaturedWork from "../components/FeaturedWork.vue";
import ProjectCard from "../components/ProjectCard.vue";
import ContentStatus from "../components/ContentStatus.vue";

const { content, projects, settings } = useSiteContent();
const category = ref("");
const technology = ref("");
const categories = computed(() => [...new Set(projects.value.map((project) => project.category).filter(Boolean))].sort());
const technologies = computed(() => [...new Set(projects.value.flatMap((project) => tags(project.tech)))].sort());
const matching = computed(() => projects.value.filter((project) =>
  (!category.value || project.category === category.value) && (!technology.value || tags(project.tech).includes(technology.value)),
));
const featured = computed(() => settings.value?.show_featured === false ? [] : matching.value.filter((project) => project.featured));
const other = computed(() => matching.value.filter((project) => !featured.value.some(({ id }) => id === project.id)));
</script>

<template>
  <div>
    <header class="page-shell pt-12 sm:pt-16">
      <h1 class="page-title">Projects</h1>
      <div v-if="projects.length > 3" class="mt-6 flex flex-wrap gap-4">
        <label class="field-label">Category<select v-model="category" class="field"><option value="">All categories</option><option v-for="item in categories" :key="item ?? ''">{{ item }}</option></select></label>
        <label class="field-label">Technology<select v-model="technology" class="field"><option value="">All technologies</option><option v-for="item in technologies" :key="item">{{ item }}</option></select></label>
      </div>
    </header>
    <div v-if="!content" class="page-shell py-8"><ContentStatus /></div>
    <FeaturedWork :projects="featured" />
    <section v-if="other.length" class="page-shell py-10" aria-labelledby="other-projects">
      <h2 id="other-projects" class="section-title mb-5">{{ featured.length ? "Other projects" : "Project list" }}</h2>
      <div class="grid gap-5 md:grid-cols-2"><ProjectCard v-for="project in other" :key="project.id" :project="project" /></div>
    </section>
    <p v-if="content && !matching.length" class="page-shell py-12 text-slate-300" role="status">{{ projects.length ? "No projects match these filters." : "No projects have been published yet." }}</p>
  </div>
</template>
