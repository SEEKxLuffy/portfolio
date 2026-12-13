<script setup lang="ts">
import { monthYear, tags, type Experience } from "../portfolio";
defineProps<{ entries: readonly Readonly<Experience>[]; compact?: boolean }>();
</script>

<template>
  <ol class="timeline grid gap-5">
    <li v-for="entry in entries" :key="entry.id" class="min-w-0 border-l-2 border-blue-400/50 pl-4 sm:pl-5">
      <p v-if="entry.start_date || entry.end_date" class="text-sm font-semibold text-cyan-200">{{ monthYear(entry.start_date) }}<span v-if="entry.start_date"> – </span>{{ monthYear(entry.end_date) || 'Present' }}</p>
      <h3 class="mt-1 text-lg font-semibold">{{ entry.job_title }}</h3>
      <p class="text-slate-300">{{ [entry.company, entry.employment_type, entry.location].filter(Boolean).join(" · ") }}</p>
      <p v-if="entry.description" class="mt-2 whitespace-pre-line leading-7 text-slate-300">{{ entry.description }}</p>
      <p v-if="entry.achievements" class="mt-2 whitespace-pre-line leading-7 text-slate-300">{{ entry.achievements }}</p>
      <ul v-if="entry.technologies && !compact" class="mt-3 flex flex-wrap gap-2"><li v-for="technology in tags(entry.technologies)" :key="technology" class="tech-tag">{{ technology }}</li></ul>
    </li>
  </ol>
</template>
