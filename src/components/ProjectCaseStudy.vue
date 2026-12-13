<script setup lang="ts">
import { computed } from "vue";
import { mediaUrl } from "../api";
import { externalUrl, tags, type CaseStudy, type Project } from "../portfolio";
import ProjectFlow from "./ProjectFlow.vue";
const props = defineProps<{ project: Readonly<Project>; previewUrls?: Readonly<Record<number, string>>; preview?: boolean }>();
const sections: { key: keyof CaseStudy; title: string }[] = [
  { key: "overview", title: "Overview" }, { key: "requirements", title: "Requirements" },
  { key: "challenge", title: "The challenge" }, { key: "solution", title: "Proposed solution" },
  { key: "implementation", title: "Implementation" }, { key: "architecture", title: "Architecture" },
  { key: "technicalChallenges", title: "Technical challenges" }, { key: "outcomes", title: "Outcomes" },
  { key: "lessons", title: "Lessons learned" },
];
const populated = computed(() => sections.flatMap(({ key, title }) => {
  const value = props.project.case_study[key];
  return typeof value === "string" && value ? [{ key, title, value }] : [];
}));
function image(id: number) {
  return props.previewUrls ? props.previewUrls[id] : mediaUrl(id);
}
</script>

<template>
  <article>
    <header class="border-b border-white/10 pb-8">
      <p v-if="project.category || project.status" class="flex flex-wrap gap-x-3 text-sm font-semibold text-cyan-200"><span>{{ project.category }}</span><span>{{ project.status }}</span></p>
      <component :is="preview ? 'h2' : 'h1'" class="page-title mt-2 wrap-anywhere">{{ project.title }}</component>
      <p class="mt-4 max-w-3xl text-lg leading-8 text-slate-300 wrap-anywhere">{{ project.description }}</p>
      <img v-if="project.thumbnail_id && image(project.thumbnail_id)" :src="image(project.thumbnail_id)" :alt="project.thumbnail_alt || ''" width="1120" height="630" class="mt-6 max-h-[28rem] w-full rounded-xl object-cover" />
    </header>
    <div class="grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <aside class="space-y-4">
        <div v-if="project.role"><h2 class="text-lg font-semibold">My role</h2><p class="mt-2 whitespace-pre-line text-slate-300">{{ project.role }}</p></div>
        <p v-if="project.duration" class="text-slate-300">{{ project.duration }}</p>
        <ul v-if="project.tech" aria-label="Technologies" class="flex flex-wrap gap-2"><li v-for="technology in tags(project.tech)" :key="technology" class="tech-tag">{{ technology }}</li></ul>
        <div class="flex flex-wrap gap-4">
          <a v-if="externalUrl(project.github)" :href="externalUrl(project.github)" target="_blank" rel="noopener noreferrer" class="text-action">GitHub</a>
          <a v-if="externalUrl(project.live)" :href="externalUrl(project.live)" target="_blank" rel="noopener noreferrer" class="text-action">Live demo</a>
        </div>
      </aside>
      <div class="min-w-0 space-y-8">
        <ProjectFlow v-if="project.case_study.flow?.length" :steps="project.case_study.flow" />
        <section v-if="project.case_study.contributions?.length">
          <h2 class="section-title">What I worked on</h2>
          <div class="mt-4 space-y-3">
            <div v-for="(contribution, index) in project.case_study.contributions" :key="index" class="surface p-5">
              <h3 class="font-semibold">{{ contribution.title }}</h3><p class="mt-2 whitespace-pre-line leading-7 text-slate-300 wrap-anywhere">{{ contribution.description }}</p>
            </div>
          </div>
        </section>
        <section v-for="section in populated" :key="section.key">
          <h2 class="section-title">{{ section.title }}</h2><p class="mt-3 whitespace-pre-line leading-7 text-slate-300 wrap-anywhere">{{ section.value }}</p>
        </section>
        <section v-if="project.case_study.gallery?.length">
          <h2 class="section-title">Project gallery</h2>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <figure v-for="(item,index) in project.case_study.gallery" :key="index" class="surface overflow-hidden">
              <img v-if="image(item.id)" :src="image(item.id)" :alt="item.alt || ''" width="640" height="360" class="h-auto w-full" loading="lazy" />
              <figcaption v-if="item.caption" class="p-3 text-sm text-slate-300">{{ item.caption }}</figcaption>
            </figure>
          </div>
        </section>
      </div>
    </div>
  </article>
</template>
