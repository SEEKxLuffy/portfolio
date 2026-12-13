<script setup lang="ts">
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";
import Qualifications from "../components/Qualifications.vue";
const { content } = useSiteContent();
</script>
<template>
  <div class="page-shell max-w-4xl space-y-7 py-12 sm:py-16">
    <h1 class="page-title">Qualifications</h1>
    <ContentStatus />
    <Qualifications v-if="content" :education="content.education" :certifications="content.certifications" />
    <p v-if="content && !content.education.length && !content.certifications.length" class="text-slate-300">No qualifications have been added yet.</p>
  </div>
</template>
