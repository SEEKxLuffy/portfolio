<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { adminJson } from "../adminSession";
import { jsonBody } from "../api";
import { confirmAction, notify, problemMessage } from "../adminUi";

interface Message { id: number; name: string; email: string; subject: string | null; message: string; is_read: boolean; archived_at: string | null; created_at: string; }
const messages = ref<Message[]>([]);
const selection = ref<number>();
const selected = computed(() => messages.value.find(({ id }) => id === selection.value));
const search = ref("");
const filter = ref("inbox");
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const filtered = computed(() => messages.value.filter((item) => {
  const status = filter.value === "archived" ? Boolean(item.archived_at) : !item.archived_at && (filter.value !== "unread" || !item.is_read);
  return status && [item.name, item.email, item.subject, item.message].some((value) => value?.toLowerCase().includes(search.value.toLowerCase()));
}));

async function load() {
  loading.value = true; error.value = "";
  try { messages.value = await adminJson<Message[]>("/api/messages"); }
  catch (problem) { error.value = problemMessage(problem); }
  finally { loading.value = false; }
}
onMounted(load);

async function update(item: Message, change: { is_read?: boolean; archived?: boolean }) {
  busy.value = true; error.value = "";
  try {
    const updated = await adminJson<Message>("/api/messages/" + item.id, jsonBody("PUT", change));
    messages.value = messages.value.map((message) => message.id === updated.id ? updated : message);
    if (change.archived !== undefined) {
      selection.value = undefined;
      notify(change.archived ? "Message archived." : "Message restored.");
    }
  } catch (problem) { error.value = problemMessage(problem); }
  finally { busy.value = false; }
}
async function remove(item: Message) {
  if (!await confirmAction("Delete this message?", "This permanently removes the message from the inbox.")) return;
  busy.value = true; error.value = "";
  try {
    await adminJson("/api/messages/" + item.id, { method: "DELETE" });
    messages.value = messages.value.filter(({ id }) => id !== item.id);
    selection.value = undefined;
    notify("Message deleted.");
  } catch (problem) { error.value = problemMessage(problem); }
  finally { busy.value = false; }
}
function open(item: Message) {
  selection.value = item.id;
  if (!item.is_read && !busy.value) void update(item, { is_read: true });
}
</script>
<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>Contact messages</h1></header>
    <p v-if="error" role="alert" class="text-rose-200">{{ error }} <button type="button" class="text-action" @click="load">Try again</button></p>
    <div class="flex flex-wrap gap-4">
      <label class="field-label">Search messages<input v-model="search" class="field" type="search" /></label>
      <label class="field-label">Mailbox<select v-model="filter" class="field" @change="selection = undefined"><option value="inbox">Inbox</option><option value="unread">Unread</option><option value="archived">Archive</option></select></label>
    </div>
    <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div>
        <p v-if="loading" role="status" class="text-slate-300">Loading messages…</p>
        <p v-else-if="!filtered.length && !error" class="text-slate-300">No matching messages.</p>
        <ul v-else class="space-y-2">
          <li v-for="item in filtered" :key="item.id"><button type="button" class="surface w-full p-4 text-left hover:border-blue-300/60" :aria-pressed="selection === item.id" @click="open(item)"><span class="block font-semibold wrap-anywhere">{{ item.subject || 'No subject' }}</span><span class="text-sm text-slate-300 wrap-anywhere">{{ item.name }} · {{ item.is_read ? "Read" : "Unread" }}</span></button></li>
        </ul>
      </div>
      <article v-if="selected" class="surface min-w-0 self-start p-5">
        <h2 class="section-title wrap-anywhere">{{ selected.subject || 'No subject' }}</h2>
        <p class="mt-2 text-slate-300 wrap-anywhere">{{ selected.name }} · {{ selected.email }}</p>
        <p class="my-5 whitespace-pre-wrap text-slate-200 wrap-anywhere">{{ selected.message }}</p>
        <div class="flex flex-wrap gap-2">
          <a :href="'mailto:' + encodeURIComponent(selected.email) + '?subject=' + encodeURIComponent('Re: ' + (selected.subject || 'Portfolio message'))" class="button-primary">Reply by email</a>
          <button type="button" class="button-secondary" :disabled="busy" @click="update(selected, { is_read: !selected.is_read })">{{ selected.is_read ? "Mark unread" : "Mark read" }}</button>
          <button type="button" class="button-secondary" :disabled="busy" @click="update(selected, { archived: !selected.archived_at })">{{ selected.archived_at ? "Restore" : "Archive" }}</button>
          <button type="button" class="button-danger" :disabled="busy" @click="remove(selected)">Delete</button>
        </div>
      </article>
    </div>
  </section>
</template>
