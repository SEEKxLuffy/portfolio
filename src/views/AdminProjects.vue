<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { jsonBody } from "../api";
import { confirmAction, notify, problemMessage, useUnsavedChanges } from "../adminUi";
import type { CaseStudy, Media, Project } from "../portfolio";
import ProjectCaseStudy from "../components/ProjectCaseStudy.vue";

type ProjectDraft = Omit<Project, "case_study"> & { case_study: Required<CaseStudy> };
const caseFields = [
  ["overview", "Overview"], ["requirements", "Business requirements"], ["challenge", "Business problem"],
  ["solution", "Proposed solution"], ["implementation", "Implementation details"], ["architecture", "Architecture"],
  ["technicalChallenges", "Technical challenges"], ["outcomes", "Verified outcomes"], ["lessons", "Lessons learned"],
] as const;
const empty = (): ProjectDraft => ({
  id: 0, title: "", slug: "", description: "", category: "", status: "", duration: "", role: "",
  tech: "", github: "", live: "", published: false, featured: false, display_order: 100, thumbnail_id: null, thumbnail_alt: null,
  case_study: {
    overview: "", requirements: "", challenge: "", solution: "", implementation: "",
    architecture: "", technicalChallenges: "", outcomes: "", lessons: "", contributions: [], flow: [], gallery: [],
  },
});

const projects = ref<Project[]>([]);
const media = ref<Media[]>([]);
const draft = ref(empty());
const snapshot = ref("");
const editing = ref(false);
const preview = ref(false);
const previewUrls = ref<Record<number, string>>({});
const steps = ref("");
const search = ref("");
const filter = ref("");
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const dirty = computed(() => editing.value && JSON.stringify([draft.value, steps.value]) !== snapshot.value);
const selectedImage = ref<number | null>(null);
const visible = computed(() => projects.value.filter((item) =>
  item.title.toLowerCase().includes(search.value.toLowerCase()) &&
  (!filter.value || (filter.value === "published" ? item.published : !item.published)),
));
useUnsavedChanges(dirty);

async function load() {
  loading.value = true; error.value = "";
  try {
    [projects.value, media.value] = await Promise.all([
      adminJson<Project[]>("/api/admin/projects"), adminJson<Media[]>("/api/admin/media"),
    ]);
  } catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);

async function open(item?: Project) {
  if (dirty.value && !await confirmAction("Discard edits?", "The current project has unsaved changes.", "Discard edits")) return;
  draft.value = { ...empty(), ...item, case_study: { ...empty().case_study, ...(item ? JSON.parse(JSON.stringify(item.case_study)) : {}) } };
  steps.value = draft.value.case_study.flow.join("\n");
  snapshot.value = JSON.stringify([draft.value, steps.value]);
  error.value = ""; selectedImage.value = null; editing.value = true; preview.value = false;
}
function setDefaultSlug() {
  if (draft.value.id || draft.value.slug) return;
  draft.value.slug = draft.value.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/, "");
}
async function closeEditor() {
  if (!dirty.value || await confirmAction("Discard edits?", "The current project has unsaved changes.", "Discard edits")) editing.value = false;
}
function projectPayload() {
  return {
    ...draft.value,
    thumbnail_alt: media.value.find((item) => item.id === draft.value.thumbnail_id)?.alt ?? null,
    case_study: { ...draft.value.case_study, flow: steps.value.split("\n").map((item) => item.trim()).filter(Boolean) },
  };
}
function addImage() {
  const asset = media.value.find(({ id }) => id === selectedImage.value);
  if (!asset || draft.value.case_study.gallery.some(({ id }) => id === asset.id)) return;
  draft.value.case_study.gallery.push({ id: asset.id, alt: asset.alt, caption: asset.caption });
  selectedImage.value = null;
}
async function openPreview() {
  const project = projectPayload();
  const ids = [...new Set([project.thumbnail_id, ...project.case_study.gallery.map(({ id }) => id)])].filter((id): id is number => id !== null);
  const urls = await Promise.allSettled(ids.map(async (id) => [id, (await adminJson<{ url: string }>("/api/admin/media/" + id + "/preview")).url] as const));
  previewUrls.value = Object.fromEntries(urls.flatMap((result) => result.status === "fulfilled" ? [result.value] : []));
  preview.value = true;
}
async function save() {
  saving.value = true; error.value = "";
  try {
    const id = draft.value.id;
    await adminJson("/api/projects" + (id ? "/" + id : ""), jsonBody(id ? "PUT" : "POST", projectPayload()));
    editing.value = false; preview.value = false;
    notify(draft.value.published ? "Published project saved." : "Draft saved.");
    await load();
  } catch (problem) { error.value = problemMessage(problem); }
  finally { saving.value = false; }
}
async function remove(item: Project) {
  if (!await confirmAction("Delete " + item.title + "?", "This removes the project and its case study. Media files stay in the library.")) return;
  try {
    await adminJson("/api/projects/" + item.id, { method: "DELETE" });
    if (draft.value.id === item.id) editing.value = false;
    notify("Project deleted.");
    await load();
  } catch (problem) { error.value = problemMessage(problem); }
}
const imageChoices = computed(() => media.value.filter((asset) => asset.mime_type.startsWith("image/")));
</script>

<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>Projects</h1><button type="button" class="button-primary" @click="open()">New project</button></header>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Retry list</button></p>
    <div v-if="preview" class="surface p-4 sm:p-6">
      <button type="button" class="button-secondary mb-5" @click="preview = false">Back to editor</button>
      <ProjectCaseStudy :project="projectPayload()" :preview-urls="previewUrls" preview />
    </div>
    <form v-else-if="editing" class="space-y-4" @submit.prevent="save">
      <fieldset class="surface grid gap-4 px-4 pb-5 sm:grid-cols-2 sm:px-5">
        <legend class="px-2 text-lg font-semibold">{{ draft.id ? "Edit project" : "New project" }}</legend>
        <label class="field-label">Title<input v-model.trim="draft.title" class="field" maxlength="255" required @blur="setDefaultSlug" /></label>
        <label class="field-label">URL slug<input v-model.trim="draft.slug" class="field" maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
        <label class="field-label sm:col-span-2">Short description<textarea v-model.trim="draft.description" class="field" rows="3" required></textarea></label>
        <label class="field-label">Category<input v-model.trim="draft.category" class="field" maxlength="120" /></label>
        <label class="field-label">Project status<input v-model.trim="draft.status" class="field" maxlength="40" placeholder="For example, Completed" /></label>
        <label class="field-label">Duration<input v-model.trim="draft.duration" class="field" maxlength="120" /></label>
        <label class="field-label">My role<input v-model.trim="draft.role" class="field" /></label>
        <label class="field-label sm:col-span-2">Technologies (comma separated)<input v-model.trim="draft.tech" class="field" /></label>
        <label class="field-label">Public GitHub URL<input v-model.trim="draft.github" type="url" class="field" /></label>
        <label class="field-label">Public live demo URL<input v-model.trim="draft.live" type="url" class="field" /></label>
      </fieldset>
      <fieldset class="surface grid gap-4 px-4 pb-5 sm:grid-cols-2 sm:px-5">
        <legend class="px-2 text-lg font-semibold">Publishing</legend>
        <label class="field-label">Visibility<select v-model="draft.published" class="field"><option :value="false">Draft</option><option :value="true">Published</option></select></label>
        <label class="field-label">Display order<input v-model.number="draft.display_order" class="field" type="number" min="0" required /></label>
        <label class="flex min-h-11 items-center gap-2"><input v-model="draft.featured" type="checkbox" /> Feature on the homepage</label>
        <label class="field-label">Thumbnail<select v-model="draft.thumbnail_id" class="field"><option :value="null">No thumbnail</option><option v-for="asset in imageChoices" :key="asset.id" :value="asset.id">{{ asset.label }}</option></select></label>
        <RouterLink to="/admin/media" class="text-action w-fit">Upload images in the media library</RouterLink>
      </fieldset>
      <details class="surface p-4 sm:p-5" open>
        <summary class="cursor-pointer text-lg font-semibold">Case study</summary>
        <div class="mt-4 grid gap-4 lg:grid-cols-2">
          <label v-for="[key, label] in caseFields" :key="key" class="field-label">{{ label }}<textarea v-model.trim="draft.case_study[key]" class="field" rows="3"></textarea></label>
          <label class="field-label lg:col-span-2">Workflow steps (one per line)<textarea v-model="steps" class="field" rows="3"></textarea></label>
        </div>
        <h2 class="mt-5 font-semibold">Contributions</h2>
        <div v-for="(item,index) in draft.case_study.contributions" :key="index" class="mt-3 grid gap-2 rounded-lg border border-white/10 p-3">
          <label class="field-label">Contribution title<input v-model.trim="item.title" class="field" required /></label>
          <label class="field-label">Details<textarea v-model.trim="item.description" class="field" rows="2" required></textarea></label>
          <button type="button" class="button-secondary w-fit" @click="draft.case_study.contributions.splice(index,1)">Remove contribution</button>
        </div>
        <button type="button" class="button-secondary mt-3" @click="draft.case_study.contributions.push({ title: '', description: '' })">Add contribution</button>
        <h2 class="mt-5 font-semibold">Screenshot gallery</h2>
        <div class="mt-2 flex flex-wrap items-end gap-2"><label class="field-label">Choose an image<select v-model="selectedImage" class="field"><option :value="null">Select media</option><option v-for="asset in imageChoices" :key="asset.id" :value="asset.id">{{ asset.label }}</option></select></label><button type="button" class="button-secondary" :disabled="!selectedImage" @click="addImage">Add to gallery</button></div>
        <div v-for="(item,index) in draft.case_study.gallery" :key="item.id" class="mt-3 grid gap-2 rounded-lg border border-white/10 p-3">
          <p class="font-medium">{{ media.find(({ id }) => id === item.id)?.label }}</p>
          <label class="field-label">Alternative text<input v-model="item.alt" class="field" /></label>
          <label class="field-label">Caption<input v-model="item.caption" class="field" /></label>
          <button type="button" class="button-secondary w-fit" @click="draft.case_study.gallery.splice(index,1)">Remove from gallery</button>
        </div>
      </details>
      <div class="flex flex-wrap gap-3">
        <button type="submit" class="button-primary" :disabled="saving">{{ saving ? "Saving…" : "Save project" }}</button>
        <button type="button" class="button-secondary" @click="openPreview">Preview case study</button>
        <button type="button" class="button-secondary" @click="closeEditor">Cancel</button>
      </div>
    </form>
    <div class="flex flex-wrap gap-4">
      <label class="field-label">Search projects<input v-model="search" type="search" class="field" /></label>
      <label class="field-label">Visibility<select v-model="filter" class="field"><option value="">All</option><option value="published">Published</option><option value="draft">Drafts</option></select></label>
    </div>
    <p v-if="loading" role="status" class="text-slate-300">Loading projects…</p>
    <p v-else-if="!visible.length && !error" class="text-slate-300">No matching projects.</p>
    <ul v-else class="grid gap-3">
      <li v-for="item in visible" :key="item.id" class="surface flex flex-wrap items-center justify-between gap-4 p-4">
        <div class="min-w-0"><h2 class="font-semibold wrap-anywhere">{{ item.title }}</h2><p class="text-sm text-slate-300">{{ item.published ? "Published" : "Draft" }}<span v-if="item.featured"> · Featured</span> · Order {{ item.display_order }}</p></div>
        <div class="flex flex-wrap gap-2"><button type="button" class="button-secondary" @click="open(item)">Edit</button><button type="button" class="button-danger" @click="remove(item)">Delete</button></div>
      </li>
    </ul>
  </section>
</template>
