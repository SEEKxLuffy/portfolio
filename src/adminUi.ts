import { onMounted, onUnmounted, readonly, ref, type Ref } from "vue";
import { onBeforeRouteLeave } from "vue-router";

const toast = ref<{ text: string; error: boolean } | null>(null);
const prompt = ref<{ title: string; description: string; confirmLabel: string } | null>(null);
let confirmResult: ((accepted: boolean) => void) | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function notify(text: string, error = false) {
  clearTimeout(toastTimer);
  toast.value = { text, error };
  toastTimer = setTimeout(() => { toast.value = null; }, 6000);
}

export function confirmAction(title: string, description: string, confirmLabel = "Delete") {
  confirmResult?.(false);
  prompt.value = { title, description, confirmLabel };
  return new Promise<boolean>((resolve) => { confirmResult = resolve; });
}

export function finishConfirmation(accepted: boolean) {
  confirmResult?.(accepted);
  confirmResult = undefined;
  prompt.value = null;
}

export function useAdminUi() {
  return { toast: readonly(toast), prompt: readonly(prompt) };
}

export function useUnsavedChanges(dirty: Readonly<Ref<boolean>>) {
  function reload(event: BeforeUnloadEvent) {
    if (dirty.value) event.preventDefault();
  }
  onBeforeRouteLeave(() => !dirty.value || confirmAction("Discard changes?", "The changes on this page have not been saved.", "Discard changes"));
  onMounted(() => window.addEventListener("beforeunload", reload));
  onUnmounted(() => window.removeEventListener("beforeunload", reload));
}

export function problemMessage(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError) && error.name !== "TimeoutError"
    ? error.message : "The request could not be completed. Try again.";
}
