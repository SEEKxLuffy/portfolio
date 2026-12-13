<script setup lang="ts">
import ContentStatus from "../components/ContentStatus.vue";
import { useSiteContent } from "../siteContent";
const { content } = useSiteContent();
</script>
<template>
  <div class="page-shell space-y-7 py-12 sm:py-16">
    <h1 class="page-title">Interests</h1>
    <ContentStatus />
    <div v-if="content?.interests.length" class="grid gap-5 md:grid-cols-2">
      <article v-for="item in content.interests" :key="item.id" class="surface p-5">
        <h2 class="section-title">{{ item.name }}</h2><p v-if="item.description" class="mt-3 whitespace-pre-line leading-7 text-slate-300">{{ item.description }}</p>
      </article>
    </div>
    <p v-else-if="content" class="text-slate-300">No interests have been added yet.</p>
  </div>
</template>
