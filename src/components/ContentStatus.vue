<script setup lang="ts">
import { useSiteContent } from "../siteContent";
const { content, pending, error, retry } = useSiteContent();
</script>

<template>
  <div v-if="pending && !content" class="surface p-5 text-slate-300" role="status">Loading portfolio content…</div>
  <div v-else-if="error" class="surface flex flex-wrap items-center gap-4 p-5">
    <p class="text-slate-300" role="status">{{ error }}</p>
    <button type="button" class="button-secondary" @click="retry">Try again</button>
  </div>
</template>
