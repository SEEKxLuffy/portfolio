<script setup lang="ts">
defineProps<{ steps: readonly string[] }>();
</script>

<template>
  <figure v-if="steps.length" class="rounded-xl border border-cyan-300/15 bg-cyan-950/30 p-4 sm:p-5">
    <figcaption class="mb-3 text-sm font-semibold text-cyan-100">Project workflow</figcaption>
    <ol class="grid gap-2 sm:grid-cols-3">
      <li v-for="(step, index) in steps" :key="index" class="flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-slate-950/45 p-2.5 text-sm text-slate-100">
        <span class="font-mono font-semibold text-cyan-300">{{ index + 1 }}</span>
        <span class="min-w-0 wrap-anywhere">{{ step }}</span>
      </li>
    </ol>
  </figure>
</template>
