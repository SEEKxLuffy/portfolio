<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { jsonBody } from "../api";
import { notify, problemMessage, useUnsavedChanges } from "../adminUi";
import type { Media, SiteSettings } from "../portfolio";

const props = defineProps<{ mode: "site" | "seo" }>();
const data = ref<SiteSettings>();
const images = ref<Media[]>([]);
const baseline = ref("");
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const dirty = computed(() => Boolean(data.value) && JSON.stringify(data.value) !== baseline.value);
useUnsavedChanges(dirty);
async function load() {
  loading.value = true; error.value = "";
  try {
    const [settings, files] = await Promise.all([adminJson<SiteSettings>("/api/admin/settings"), adminJson<Media[]>("/api/admin/media")]);
    data.value = settings;
    images.value = files.filter((file) => file.mime_type.startsWith("image/"));
    baseline.value = JSON.stringify(settings);
  } catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);
async function save() {
  if (!data.value) return;
  saving.value = true; error.value = "";
  try {
    const current = data.value;
    const fields = props.mode === "site"
      ? { site_name: current.site_name, footer_text: current.footer_text, show_featured: current.show_featured, favicon_id: current.favicon_id }
      : { seo_title: current.seo_title, seo_description: current.seo_description, social_image_id: current.social_image_id };
    data.value = await adminJson<SiteSettings>("/api/admin/settings", jsonBody("PUT", fields));
    baseline.value = JSON.stringify(data.value); notify("Settings saved.");
  } catch (problem) { error.value = problemMessage(problem); }
  finally { saving.value = false; }
}
</script>
<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>{{ mode === "site" ? "Site settings" : "SEO settings" }}</h1></header>
    <p v-if="loading" role="status" class="text-slate-300">Loading settings…</p>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Try again</button></p>
    <form v-if="data" class="surface grid gap-4 p-5" @submit.prevent="save">
      <template v-if="mode === 'site'">
        <label class="field-label">Site name<input v-model.trim="data.site_name" class="field" maxlength="120" /></label>
        <label class="field-label">Footer text<textarea v-model.trim="data.footer_text" class="field" rows="3"></textarea></label>
        <label class="flex min-h-11 items-center gap-2"><input v-model="data.show_featured" type="checkbox" /> Show selected work section</label>
        <label class="field-label">Favicon<select v-model="data.favicon_id" class="field"><option :value="null">Default favicon</option><option v-for="file in images" :key="file.id" :value="file.id">{{ file.label }}</option></select></label>
        <RouterLink to="/admin/profile" class="text-action w-fit">Manage availability, contact details and social links</RouterLink>
      </template>
      <template v-else>
        <label class="field-label">Homepage title<input v-model.trim="data.seo_title" class="field" maxlength="120" /></label>
        <label class="field-label">Homepage description<textarea v-model.trim="data.seo_description" class="field" rows="3" maxlength="320"></textarea></label>
        <label class="field-label">Social sharing image<select v-model="data.social_image_id" class="field"><option :value="null">Default share image</option><option v-for="file in images" :key="file.id" :value="file.id">{{ file.label }}</option></select></label>
      </template>
      <button type="submit" class="button-primary w-fit" :disabled="saving">{{ saving ? "Saving…" : "Save settings" }}</button>
    </form>
  </section>
</template>
