<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";
import ProjectCaseStudy from "../components/ProjectCaseStudy.vue";
import NotFound from "./NotFound.vue";

const route = useRoute();
const { content, projects } = useSiteContent();
const project = computed(() => projects.value.find((item) => item.slug === route.params.slug));
</script>

<template>
  <div v-if="project" class="page-shell py-12">
    <RouterLink to="/projects" class="text-action mb-4">← All projects</RouterLink>
    <ProjectCaseStudy :project="project" />
  </div>
  <NotFound v-else-if="content" />
  <div v-else class="page-shell py-12"><h1 class="sr-only">Project case study</h1><ContentStatus /></div>
</template>
