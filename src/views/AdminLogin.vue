<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { signInAdmin } from "../adminSession";
import { problemMessage } from "../adminUi";
const router = useRouter();
const email = ref("");
const password = ref("");
const visible = ref(false);
const error = ref("");
const busy = ref(false);
async function login() {
  if (busy.value) return;
  busy.value = true; error.value = "";
  try {
    await signInAdmin(email.value, password.value);
    password.value = "";
    await router.replace("/admin");
  } catch (problem) { error.value = problemMessage(problem); }
  finally { busy.value = false; }
}
</script>
<template>
  <main class="grid min-h-screen place-items-center px-4 py-10">
    <form class="surface w-full max-w-md space-y-5 p-5 sm:p-8" @submit.prevent="login">
      <h1 class="text-3xl font-bold">Admin sign-in</h1>
      <label class="field-label">Email<input v-model.trim="email" class="field" type="email" maxlength="254" autocomplete="username" required /></label>
      <label class="field-label">Password<input v-model="password" class="field" :type="visible ? 'text' : 'password'" maxlength="256" autocomplete="current-password" required /></label>
      <button type="button" class="text-action" :aria-pressed="visible" @click="visible = !visible">{{ visible ? "Hide password" : "Show password" }}</button>
      <p v-if="error" role="alert" class="text-rose-200">{{ error }}</p>
      <div class="flex flex-wrap items-center justify-between gap-3"><button type="submit" class="button-primary" :disabled="busy">{{ busy ? "Signing in…" : "Sign in" }}</button><RouterLink to="/" class="text-action">Back to portfolio</RouterLink></div>
    </form>
  </main>
</template>
