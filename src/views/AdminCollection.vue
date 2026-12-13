<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { jsonBody } from "../api";
import { collectionFields } from "../adminFields";
import type { AdminField } from "../adminFields";
import { confirmAction, notify, problemMessage, useUnsavedChanges } from "../adminUi";

type Row = { id: number } & Record<string, string | number | null>;
const props = defineProps<{ resource: keyof typeof collectionFields; title: string }>();
const fields = computed<AdminField[]>(() => collectionFields[props.resource]);
const path = computed(() => "/api/" + props.resource);
const rows = ref<Row[]>([]);
const form = ref<Record<string, string>>({});
const baseline = ref("");
const editingId = ref<number>();
const editing = ref(false);
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const search = ref("");
const dirty = computed(() => editing.value && JSON.stringify(form.value) !== baseline.value);
const visible = computed(() => rows.value.filter((row) => fields.value.some(({ key }) => String(row[key] ?? "").toLowerCase().includes(search.value.toLowerCase()))));
useUnsavedChanges(dirty);

async function load() {
  loading.value = true; error.value = "";
  try { rows.value = await adminJson<Row[]>(path.value); }
  catch (errorValue) { error.value = problemMessage(errorValue); }
  finally { loading.value = false; }
}
onMounted(load);

async function open(row?: Row) {
  if (dirty.value && !await confirmAction("Discard changes?", "The changes to this record have not been saved.", "Discard changes")) return;
  editingId.value = row?.id;
  form.value = Object.fromEntries(fields.value.map(({ key, type }) => {
    const value = String(row?.[key] ?? (key === "display_order" ? 100 : ""));
    return [key, type === "date" ? value.slice(0, 10) : value];
  }));
  baseline.value = JSON.stringify(form.value);
  editing.value = true;
  error.value = "";
}
async function close() {
  if (!dirty.value || await confirmAction("Discard changes?", "The changes to this record have not been saved.", "Discard changes")) editing.value = false;
}
async function save() {
  saving.value = true; error.value = "";
  try {
    const id = editingId.value;
    const payload = Object.fromEntries(fields.value.map(({ key, type }) => [key, type === "number" ? Number(form.value[key]) : form.value[key]]));
    await adminJson(path.value + (id ? "/" + id : ""), jsonBody(id ? "PUT" : "POST", payload));
    editing.value = false;
    notify("Record saved.");
    await load();
  } catch (errorValue) { error.value = problemMessage(errorValue); }
  finally { saving.value = false; }
}
async function remove(row: Row) {
  if (!await confirmAction("Delete this record?", "It will be removed from the portfolio.")) return;
  try {
    await adminJson(path.value + "/" + row.id, { method: "DELETE" });
    if (editingId.value === row.id) editing.value = false;
    notify("Record deleted.");
    await load();
  } catch (errorValue) { error.value = problemMessage(errorValue); }
}
</script>
<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>{{ title }}</h1><button type="button" class="button-primary" @click="open()">Add record</button></header>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Retry list</button></p>
    <form v-if="editing" class="surface grid gap-4 p-5" @submit.prevent="save">
      <h2 class="section-title">{{ editingId ? "Edit record" : "New record" }}</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <label v-for="field in fields" :key="field.key" class="field-label" :class="{ 'sm:col-span-2': field.type === 'textarea' }">
          {{ field.label }}
          <textarea v-if="field.type === 'textarea'" v-model="form[field.key]" class="field" rows="3" :required="field.required"></textarea>
          <input v-else v-model="form[field.key]" class="field" :type="field.type || 'text'" :required="field.required" :min="field.type === 'number' ? 0 : undefined" />
        </label>
      </div>
      <div class="flex flex-wrap gap-3"><button type="submit" class="button-primary" :disabled="saving">{{ saving ? "Saving…" : "Save record" }}</button><button type="button" class="button-secondary" :disabled="saving" @click="close">Cancel</button></div>
    </form>
    <label v-if="rows.length > 5" class="field-label max-w-md">Search records <input v-model="search" class="field" type="search" /></label>
    <p v-if="loading" role="status" class="text-slate-300">Loading records…</p>
    <p v-else-if="!visible.length && !error" class="text-slate-300">No matching records.</p>
    <ul v-else class="grid gap-3">
      <li v-for="row in visible" :key="row.id" class="surface flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-4">
        <div class="min-w-0"><h2 class="font-semibold wrap-anywhere">{{ row[fields[0]?.key ?? ""] }}</h2><p class="text-sm text-slate-300 wrap-anywhere">{{ row[fields[1]?.key ?? ""] }}</p></div>
        <div class="flex flex-wrap gap-2"><button type="button" class="button-secondary" @click="open(row)">Edit</button><button type="button" class="button-danger" @click="remove(row)">Delete</button></div>
      </li>
    </ul>
  </section>
</template>
