<script setup lang="ts">
import { reactive, ref } from "vue";
import { apiJson, jsonBody } from "../api";
import { externalUrl } from "../portfolio";
import { useSiteContent } from "../siteContent";
import ContentStatus from "../components/ContentStatus.vue";

const { profile } = useSiteContent();
const form = reactive({ name: "", email: "", subject: "", message: "", website: "" });
const sending = ref(false);
const feedback = ref("");
const error = ref("");
const copyMessage = ref("");

async function send() {
  if (sending.value) return;
  sending.value = true;
  feedback.value = "";
  error.value = "";
  try {
    await apiJson("/api/messages", jsonBody("POST", form));
    Object.assign(form, { name: "", email: "", subject: "", message: "", website: "" });
    feedback.value = "Your message was received.";
  } catch (problem) {
    error.value = problem instanceof Error && problem.name !== "TimeoutError" && !(problem instanceof TypeError)
      ? problem.message : "Delivery could not be confirmed. Try again or email me directly.";
  } finally {
    sending.value = false;
  }
}

async function copyEmail() {
  if (!profile.value?.email) return;
  try {
    await navigator.clipboard.writeText(profile.value.email);
    copyMessage.value = "Email address copied.";
  } catch {
    copyMessage.value = "Copy failed. You can select the address above.";
  }
}
</script>
<template>
  <div class="page-shell py-12 sm:py-16">
    <h1 class="page-title">Contact</h1>
    <div class="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section class="surface self-start p-5 sm:p-6">
        <h2 class="section-title">Contact information</h2>
        <div class="mt-3"><ContentStatus /></div>
        <dl v-if="profile" class="space-y-3">
          <div v-if="profile.email"><dt class="font-semibold">Email</dt><dd><a :href="'mailto:' + profile.email" class="text-action wrap-anywhere">{{ profile.email }}</a></dd><dd><button type="button" class="button-secondary" @click="copyEmail">Copy email</button></dd></div>
          <div v-if="profile.phone"><dt class="font-semibold">Phone</dt><dd><a :href="'tel:' + profile.phone" class="text-action">{{ profile.phone }}</a></dd></div>
          <div v-if="profile.location"><dt class="font-semibold">Location</dt><dd class="text-slate-300">{{ profile.location }}</dd></div>
        </dl>
        <p role="status" class="mt-2 text-sm text-slate-300">{{ copyMessage }}</p>
        <div class="flex flex-wrap gap-x-5">
          <a v-if="externalUrl(profile?.github)" :href="externalUrl(profile?.github)" class="text-action">GitHub</a>
          <a v-if="externalUrl(profile?.linkedin)" :href="externalUrl(profile?.linkedin)" class="text-action">LinkedIn</a>
        </div>
      </section>
      <section class="surface p-5 sm:p-6">
        <h2 class="section-title">Send a message</h2>
        <form class="mt-5 space-y-4" @submit.prevent="send">
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="field-label">Name <input v-model.trim="form.name" class="field" maxlength="255" autocomplete="name" required /></label>
            <label class="field-label">Email <input v-model.trim="form.email" class="field" type="email" maxlength="254" autocomplete="email" required /></label>
          </div>
          <label class="field-label">Subject (optional)<input v-model.trim="form.subject" class="field" maxlength="255" /></label>
          <label class="field-label">Message <textarea v-model.trim="form.message" class="field" rows="6" maxlength="5000" required></textarea></label>
          <div class="hidden" aria-hidden="true"><label>Website <input v-model="form.website" tabindex="-1" autocomplete="off" /></label></div>
          <button type="submit" class="button-primary" :disabled="sending">{{ sending ? "Sending…" : "Send message" }}</button>
          <p v-if="feedback" role="status" class="text-emerald-300">{{ feedback }}</p>
          <p v-if="error" role="alert" class="text-rose-300">{{ error }}</p>
        </form>
      </section>
    </div>
  </div>
</template>
