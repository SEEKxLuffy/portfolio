<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { confirmAction, notify, problemMessage, useUnsavedChanges } from "../adminUi";
import { API_URL } from "../config";
import { externalUrl, type Profile } from "../portfolio";

const fields = [
  { key: "name", name: "Full name", required: true },
  { key: "job_title", name: "Professional title" }, { key: "location", name: "Location" },
  { key: "availability", name: "Availability" }, { key: "email", name: "Public email", type: "email" },
  { key: "phone", name: "Public phone", type: "tel" }, { key: "github", name: "GitHub URL", type: "url" },
  { key: "linkedin", name: "LinkedIn URL", type: "url" },
  { key: "introduction", name: "Short introduction", type: "textarea", max: 320 },
  { key: "bio", name: "Full biography", type: "textarea" },
  { key: "career_objective", name: "Career goals", type: "textarea" },
];
const profile = ref<Profile | null>(null);
const values = ref<Record<string, string>>({});
const snapshot = ref("");
const file = ref<File | null>(null);
const preview = ref("");
const loading = ref(false);
const loaded = ref(false);
const saving = ref(false);
const error = ref("");
const dirty = computed(() => loaded.value && (Boolean(file.value) || JSON.stringify(values.value) !== snapshot.value));
const image = computed(() => {
  if (preview.value) return preview.value;
  const existing = profile.value?.image;
  return existing && URL.canParse(existing, API_URL) ? externalUrl(new URL(existing, API_URL).href) : undefined;
});
useUnsavedChanges(dirty);

function clearFile() {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = ""; file.value = null;
}
onUnmounted(clearFile);
function receive(data: Profile | null) {
  profile.value = data;
  const source = (data ?? {}) as Record<string, unknown>;
  values.value = Object.fromEntries(fields.map(({ key }) => [key, String(source[key] ?? "")]));
  snapshot.value = JSON.stringify(values.value); clearFile();
}
async function load() {
  loading.value = true; error.value = "";
  try { receive(await adminJson<Profile | null>("/api/profile")); loaded.value = true; }
  catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);
function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const selected = input.files?.[0];
  input.value = "";
  if (!selected) return;
  if (selected.size > 5 * 1024 * 1024) { error.value = "The profile photo must be 5 MB or smaller."; return; }
  clearFile(); error.value = "";
  file.value = selected; preview.value = URL.createObjectURL(selected);
}
async function save() {
  saving.value = true; error.value = "";
  try {
    const form = new FormData();
    for (const [key, value] of Object.entries(values.value)) form.set(key, value);
    if (file.value) form.set("image", file.value);
    const id = profile.value?.id;
    receive(await adminJson<Profile>("/api/profile" + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body: form }));
    notify("Profile saved.");
  } catch (problem) { error.value = problemMessage(problem); }
  finally { saving.value = false; }
}
async function removeImage() {
  if (!profile.value?.id || !await confirmAction("Remove the profile photo?", "This clears the photo from the public profile.", "Remove photo")) return;
  try {
    profile.value = await adminJson<Profile>("/api/profile/" + profile.value.id + "/image", { method: "DELETE" });
    clearFile(); notify("Profile photo removed.");
  } catch (problem) { error.value = problemMessage(problem); }
}
</script>

<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>Profile</h1></header>
    <p v-if="loading" role="status" class="text-slate-300">Loading profile…</p>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button v-if="!loaded" type="button" class="text-action" @click="load">Try again</button></p>
    <form v-if="loaded" class="space-y-4" @submit.prevent="save">
      <div class="surface flex flex-wrap items-center gap-4 p-5">
        <img v-if="image" :src="image" alt="Profile photo preview" width="112" height="112" class="aspect-square w-24 rounded-xl object-cover" />
        <div class="space-y-2"><label class="field-label">Profile photo (maximum 5 MB)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="field" @change="chooseFile" /></label>
          <button v-if="file" type="button" class="button-secondary" @click="clearFile">Discard selected photo</button>
          <button v-else-if="profile?.image" type="button" class="button-secondary" @click="removeImage">Remove photo</button>
        </div>
      </div>
      <div class="surface grid gap-4 p-5 sm:grid-cols-2">
        <label v-for="field in fields" :key="field.key" class="field-label" :class="{ 'sm:col-span-2': field.type === 'textarea' }">{{ field.name }}
          <textarea v-if="field.type === 'textarea'" v-model="values[field.key]" class="field" rows="4" :maxlength="field.max || 12000"></textarea>
          <input v-else v-model.trim="values[field.key]" class="field" :type="field.type || 'text'" :required="field.required" />
        </label>
      </div>
      <button type="submit" class="button-primary" :disabled="saving">{{ saving ? "Saving…" : "Save profile" }}</button>
    </form>
  </section>
</template>
