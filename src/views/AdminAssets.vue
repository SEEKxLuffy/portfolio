<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { jsonBody, mediaUrl } from "../api";
import { confirmAction, notify, problemMessage } from "../adminUi";
import type { Media, SiteSettings } from "../portfolio";

const props = defineProps<{ mode: "media" | "resume" }>();
const entries = ref<Media[]>([]);
const settings = ref<SiteSettings>();
const label = ref("");
const alt = ref("");
const caption = ref("");
const input = ref<HTMLInputElement>();
const preview = ref<{ item: Media; url: string }>();
const editing = ref<Media>();
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const search = ref("");
const visible = computed(() => entries.value.filter((item) =>
  item.label.toLowerCase().includes(search.value.toLowerCase()) && (props.mode === "media" || item.mime_type === "application/pdf"),
));

async function load() {
  loading.value = true; error.value = "";
  try {
    [entries.value, settings.value] = await Promise.all([adminJson<Media[]>("/api/admin/media"), adminJson<SiteSettings>("/api/admin/settings")]);
  } catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);
async function upload() {
  const file = input.value?.files?.[0];
  if (!file || !label.value.trim()) return;
  if (file.size > 5 * 1024 * 1024) { error.value = "The maximum file size is 5 MB."; return; }
  busy.value = true; error.value = "";
  try {
    const form = new FormData();
    form.set("file", file); form.set("purpose", props.mode); form.set("label", label.value); form.set("alt", alt.value); form.set("caption", caption.value);
    const item = await adminJson<Media>("/api/admin/media", { method: "POST", body: form });
    if (input.value) input.value.value = "";
    label.value = ""; alt.value = ""; caption.value = "";
    entries.value.unshift(item);
    notify("File uploaded. " + (props.mode === "resume" ? "Choose Publish PDF to replace the current résumé." : "Select it in the project editor to use it."));
  } catch (problem) { error.value = problemMessage(problem); }
  finally { busy.value = false; }
}
async function publish(item: Media | null) {
  if (!await confirmAction(item ? "Publish this résumé?" : "Remove the PDF download?", "The web résumé remains available. Previously uploaded files remain in the media library.", item ? "Publish PDF" : "Remove download")) return;
  busy.value = true; error.value = "";
  try {
    await adminJson("/api/admin/settings", jsonBody("PUT", { resume_id: item?.id ?? null }));
    if (settings.value) { settings.value.resume_id = item?.id ?? null; settings.value.resume_updated_at = item?.created_at ?? null; }
    notify(item ? "Résumé PDF published." : "Public PDF download removed.");
  } catch (problem) { error.value = problemMessage(problem); }
  finally { busy.value = false; }
}
async function open(item: Media) {
  try {
    const result = await adminJson<{ url: string }>("/api/admin/media/" + item.id + "/preview");
    preview.value = { item, url: result.url };
  } catch (problem) { error.value = problemMessage(problem); }
}
async function saveDetails() {
  if (!editing.value) return;
  const item = editing.value;
  try {
    await adminJson("/api/admin/media/" + item.id, jsonBody("PUT", item));
    entries.value = entries.value.map((entry) => entry.id === item.id ? item : entry);
    editing.value = undefined;
    notify("Media details saved.");
  } catch (problem) { error.value = problemMessage(problem); }
}
async function remove(item: Media) {
  if (!await confirmAction("Archive this file?", "It will no longer appear in media selection. The stored file remains available for recovery.", "Archive file")) return;
  try {
    await adminJson("/api/admin/media/" + item.id, { method: "DELETE" });
    entries.value = entries.value.filter(({ id }) => id !== item.id);
    if (preview.value?.item.id === item.id) preview.value = undefined;
    if (editing.value?.id === item.id) editing.value = undefined;
    notify("File archived.");
  } catch (problem) { error.value = problemMessage(problem); }
}
</script>
<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>{{ mode === "resume" ? "Résumé PDF" : "Media library" }}</h1></header>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Retry list</button></p>
    <div v-if="mode === 'resume' && settings?.resume_id" class="surface flex flex-wrap items-center gap-4 p-4">
      <a :href="mediaUrl(settings.resume_id)" class="button-secondary">Download current PDF</a>
      <p v-if="settings.resume_updated_at" class="text-sm text-slate-300">Uploaded {{ new Date(settings.resume_updated_at).toLocaleDateString() }}</p>
      <button type="button" :disabled="busy" class="button-danger" @click="publish(null)">Remove public download</button>
    </div>
    <form class="surface grid gap-4 p-5" @submit.prevent="upload">
      <h2 class="section-title">{{ mode === "resume" ? "Upload PDF" : "Upload an image" }}</h2>
      <label class="field-label">File (maximum 5 MB)<input ref="input" type="file" class="field" :accept="mode === 'resume' ? 'application/pdf' : 'image/png,image/jpeg,image/webp,image/gif'" required /></label>
      <label class="field-label">File label<input v-model.trim="label" class="field" maxlength="255" required /></label>
      <template v-if="mode === 'media'"><label class="field-label">Alternative text<input v-model.trim="alt" class="field" maxlength="320" /></label><label class="field-label">Caption<input v-model.trim="caption" class="field" maxlength="320" /></label></template>
      <button type="submit" class="button-primary w-fit" :disabled="busy">{{ busy ? "Working…" : "Upload file" }}</button>
    </form>
    <div v-if="preview" class="surface p-5">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 class="font-semibold">{{ preview.item.label }}</h2><button type="button" class="button-secondary" @click="preview = undefined">Close preview</button></div>
      <img v-if="preview.item.mime_type.startsWith('image/')" :src="preview.url" :alt="preview.item.alt" class="max-h-[28rem] rounded-lg object-contain" />
      <a v-else :href="preview.url" target="_blank" rel="noopener noreferrer" class="text-action">Open PDF in a new tab</a>
    </div>
    <form v-if="editing" class="surface grid gap-3 p-5" @submit.prevent="saveDetails">
      <h2 class="section-title">Edit media details</h2>
      <label class="field-label">File label<input v-model.trim="editing.label" class="field" maxlength="255" required /></label>
      <label class="field-label">Alternative text<input v-model.trim="editing.alt" class="field" maxlength="320" /></label>
      <label class="field-label">Caption<input v-model.trim="editing.caption" class="field" maxlength="320" /></label>
      <div class="flex flex-wrap gap-2"><button type="submit" class="button-primary">Save details</button><button type="button" class="button-secondary" @click="editing = undefined">Cancel</button></div>
    </form>
    <label v-if="entries.length" class="field-label max-w-md">Search files<input v-model="search" class="field" type="search" /></label>
    <p v-if="loading" role="status" class="text-slate-300">Loading files…</p>
    <p v-else-if="!visible.length && !error" class="text-slate-300">No matching files.</p>
    <ul v-else class="space-y-3">
      <li v-for="item in visible" :key="item.id" class="surface flex flex-wrap items-center justify-between gap-4 p-4">
        <div class="min-w-0"><h2 class="font-semibold wrap-anywhere">{{ item.label }}</h2><p class="text-sm text-slate-300">{{ item.mime_type }} · {{ Math.ceil(item.byte_size / 1024) }} KB{{ item.referenced ? " · In use" : "" }}</p></div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="button-secondary" @click="open(item)">Preview</button>
          <button type="button" class="button-secondary" @click="editing = { ...item }">Edit details</button>
          <button v-if="mode === 'resume' && settings?.resume_id !== item.id" type="button" class="button-primary" :disabled="busy" @click="publish(item)">Publish PDF</button>
          <button type="button" class="button-danger" :disabled="item.referenced || settings?.resume_id === item.id" @click="remove(item)">Archive</button>
        </div>
      </li>
    </ul>
  </section>
</template>
