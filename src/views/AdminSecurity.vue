<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { getAdminSession, signOutAdmin } from "../adminSession";

const router = useRouter();
const expiry = computed(() => getAdminSession()?.expiresAt);
const busy = ref(false);
async function signOut() {
  busy.value = true;
  await signOutAdmin();
  await router.replace("/admin/login");
}
</script>
<template>
  <section class="admin-shell space-y-5">
    <header class="admin-heading"><h1>Security</h1></header>
    <div class="surface space-y-4 p-5">
      <h2 class="section-title">Current session</h2>
      <p v-if="expiry" class="text-slate-300">Expires {{ new Date(expiry).toLocaleString() }}.</p>
      <p class="text-slate-300">Admin credentials are managed in the backend environment. Restarting the backend signs out all sessions.</p>
      <button type="button" class="button-secondary" :disabled="busy" @click="signOut">Sign out of this session</button>
    </div>
  </section>
</template>
