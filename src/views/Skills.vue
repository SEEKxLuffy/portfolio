<script setup lang="ts">
import { computed } from "vue";
import { useSiteContent } from "../siteContent";
import { tags } from "../portfolio";
import ContentStatus from "../components/ContentStatus.vue";
const { content, projects } = useSiteContent();
const groups = computed(() => {
  const result = new Map<string, NonNullable<typeof content.value>["skills"][number][]>();
  for (const skill of content.value?.skills ?? []) {
    const name = skill.category || "Other";
    const entries = result.get(name) ?? [];
    entries.push(skill);
    result.set(name, entries);
  }
  return result;
});
const linkedProjects = (name: string) => projects.value.filter(
  ({ tech }) => tags(tech).some((tag) => tag.toLowerCase() === name.toLowerCase()),
);
</script>
<template>
  <div class="page-shell space-y-7 py-12 sm:py-16">
    <h1 class="page-title">Skills</h1>
    <ContentStatus />
    <div v-if="groups.size" class="grid gap-5 lg:grid-cols-2">
      <section v-for="[category, items] in groups" :key="category" class="surface p-5">
        <h2 class="section-title">{{ category }}</h2>
        <ul class="mt-4 grid gap-3">
          <li v-for="item in items" :key="item.id" class="border-b border-white/10 pb-2 last:border-0">
            <h3 class="font-semibold">{{ item.name }}</h3>
            <div v-if="linkedProjects(item.name).length" class="flex flex-wrap gap-x-4">
              <RouterLink v-for="project in linkedProjects(item.name)" :key="project.id" :to="'/projects/' + project.slug" class="text-action">{{ project.title }}</RouterLink>
            </div>
          </li>
        </ul>
      </section>
    </div>
    <p v-else-if="content" class="text-slate-300">No skills have been added yet.</p>
  </div>
</template>
