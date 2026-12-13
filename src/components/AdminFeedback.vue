<script setup lang="ts">
import { ref, watch } from "vue";
import { finishConfirmation, useAdminUi } from "../adminUi";

const { toast, prompt } = useAdminUi();
const dialog = ref<HTMLDialogElement | null>(null);
watch(prompt, (request) => {
  if (request && !dialog.value?.open) dialog.value?.showModal();
  if (!request && dialog.value?.open) dialog.value.close();
}, { flush: "post" });
</script>

<template>
  <dialog ref="dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description" class="m-auto w-[min(90%,29rem)] rounded-xl border border-white/15 bg-slate-900 p-6 text-white backdrop:bg-black/75" @close="finishConfirmation(false)">
    <template v-if="prompt">
      <h2 id="confirm-title" class="section-title">{{ prompt.title }}</h2>
      <p id="confirm-description" class="mt-2 text-slate-300">{{ prompt.description }}</p>
      <div class="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" autofocus class="button-secondary" @click="finishConfirmation(false)">Cancel</button>
        <button type="button" class="button-danger" @click="finishConfirmation(true)">{{ prompt.confirmLabel }}</button>
      </div>
    </template>
  </dialog>
  <div aria-live="polite" aria-atomic="true" class="pointer-events-none fixed inset-x-4 bottom-4 z-50 sm:left-auto sm:max-w-sm">
    <p v-if="toast" class="surface p-4 shadow-xl" :class="toast.error ? 'text-rose-200' : 'text-emerald-200'">{{ toast.text }}</p>
  </div>
</template>
