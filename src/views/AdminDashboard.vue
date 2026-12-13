<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { problemMessage } from "../adminUi";
import type { Project, SiteContent } from "../portfolio";

const content = ref<SiteContent>();
const projects = ref<Project[]>([]);
const messages = ref<{ is_read: boolean; archived_at: string | null }[]>([]);
const activity = ref<{ id: string; action: string; entity: string; record_id: string; created_at: string }[]>([]);
const loading = ref(false);
const error = ref("");
const counts = computed(() => [
  { label: "Projects", value: projects.value.length },
  { label: "Published", value: projects.value.filter((item) => item.published).length },
  { label: "Drafts", value: projects.value.filter((item) => !item.published).length },
  { label: "Featured and published", value: projects.value.filter((item) => item.featured && item.published).length },
  { label: "Skills", value: content.value?.skills.length ?? 0 },
  { label: "Experience entries", value: content.value?.experience.length ?? 0 },
  { label: "Unread inbox messages", value: messages.value.filter((item) => !item.is_read && !item.archived_at).length },
]);
async function load() {
  loading.value = true; error.value = "";
  try {
    [content.value, projects.value, messages.value, activity.value] = await Promise.all([
      adminJson<SiteContent>("/api/site"), adminJson<Project[]>("/api/admin/projects"),
      adminJson<typeof messages.value>("/api/messages"), adminJson<typeof activity.value>("/api/admin/audit"),
    ]);
  } catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);
</script>
<template>
  <section class="admin-shell space-y-6">
    <header class="admin-heading"><h1>Dashboard</h1><RouterLink to="/" class="button-secondary">View portfolio</RouterLink></header>
    <div class="flex flex-wrap gap-2"><RouterLink to="/admin/projects" class="button-primary">Manage projects</RouterLink><RouterLink to="/admin/messages" class="button-secondary">Open inbox</RouterLink><RouterLink to="/admin/profile" class="button-secondary">Edit profile</RouterLink></div>
    <p v-if="loading" role="status" class="text-slate-300">Loading dashboard…</p>
    <p v-else-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Try again</button></p>
    <template v-else-if="content">
      <dl class="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
        <div v-for="count in counts" :key="count.label" class="surface min-w-0 p-4"><dt class="text-sm text-slate-300">{{ count.label }}</dt><dd class="mt-2 text-3xl font-semibold">{{ count.value }}</dd></div>
      </dl>
      <section class="surface p-5">
        <h2 class="section-title">Recent administrative activity</h2>
        <p v-if="!activity.length" class="mt-3 text-slate-300">No activity recorded yet.</p>
        <ul v-else class="mt-3 divide-y divide-white/10">
          <li v-for="item in activity" :key="item.id" class="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>{{ item.entity.replaceAll("_", " ") }} · {{ item.action }} <span v-if="item.record_id" class="text-slate-400">#{{ item.record_id }}</span></span>
            <time :datetime="item.created_at" class="text-sm text-slate-300">{{ new Date(item.created_at).toLocaleString() }}</time>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>
