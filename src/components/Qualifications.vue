<script setup lang="ts">
import { externalUrl, monthYear, type Education, type Certification } from "../portfolio";
defineProps<{ education: readonly Readonly<Education>[]; certifications: readonly Readonly<Certification>[] }>();
</script>

<template>
  <section v-if="education.length">
    <h2 class="section-title">Education</h2>
    <ul class="mt-4 grid gap-4">
      <li v-for="item in education" :key="item.id" class="surface p-4">
        <h3 class="font-semibold">{{ item.degree }}</h3>
        <p class="text-slate-300">{{ item.institution }}<span v-if="item.start_year || item.end_year"> · {{ [item.start_year, item.end_year].filter(Boolean).join(" – ") }}</span></p>
        <p v-if="item.description" class="mt-2 whitespace-pre-line text-slate-300">{{ item.description }}</p>
      </li>
    </ul>
  </section>
  <section v-if="certifications.length">
    <h2 class="section-title">Certifications</h2>
    <ul class="mt-4 grid gap-4">
      <li v-for="item in certifications" :key="item.id" class="surface p-4">
        <h3 class="font-semibold">{{ item.name }}</h3>
        <p class="text-slate-300">{{ item.issuer }}<span v-if="item.issue_date"> · {{ monthYear(item.issue_date) }}</span></p>
        <p v-if="item.description" class="mt-2 whitespace-pre-line text-slate-300">{{ item.description }}</p>
        <a v-if="externalUrl(item.credential_url)" :href="externalUrl(item.credential_url)" target="_blank" rel="noopener noreferrer" class="text-action">View credential</a>
      </li>
    </ul>
  </section>
</template>
