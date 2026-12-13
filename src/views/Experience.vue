<script setup lang="ts">
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";
import ExperienceTimeline from "../components/ExperienceTimeline.vue";
const { content } = useSiteContent();
</script>
<template>
  <div class="page-shell max-w-4xl space-y-6 py-12 sm:py-16">
    <h1 class="page-title">Experience</h1>
    <ContentStatus />
    <section v-if="content?.experience.length" aria-labelledby="career-timeline">
      <h2 id="career-timeline" class="sr-only">Career timeline</h2>
      <ExperienceTimeline :entries="content.experience" />
    </section>
    <p v-else-if="content" class="text-slate-300">No experience entries have been added yet.</p>
  </div>
</template>
