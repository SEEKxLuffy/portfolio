<script setup lang="ts">
import { ref } from "vue";
import AdminSidebar from "../components/AdminSidebar.vue";
import AdminFeedback from "../components/AdminFeedback.vue";

const navigation = ref<HTMLDialogElement | null>(null);
function closeNavigation() { navigation.value?.close(); }
</script>

<template>
  <div class="min-h-screen bg-slate-950">
    <a href="#admin-main" class="skip-link fixed left-3 top-3 z-[60] -translate-y-24 rounded bg-white p-3 font-bold text-slate-950 focus:translate-y-0">Skip to content</a>
    <header class="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-white/10 bg-slate-950 px-4 md:hidden">
      <span class="font-semibold">Portfolio CMS</span><button type="button" aria-haspopup="dialog" class="button-secondary" @click="navigation?.showModal()">Menu</button>
    </header>
    <dialog ref="navigation" aria-label="Portfolio CMS menu" class="m-0 h-dvh max-h-dvh w-[min(88vw,19rem)] max-w-none overflow-y-auto border-r border-white/10 bg-slate-950 text-white backdrop:bg-black/70">
      <div class="flex items-center justify-between border-b border-white/10 p-4"><span class="font-semibold">Portfolio CMS</span><button type="button" autofocus class="button-secondary" @click="closeNavigation">Close</button></div>
      <AdminSidebar @close="closeNavigation" />
    </dialog>
    <aside class="fixed inset-y-0 left-0 hidden w-56 overflow-y-auto border-r border-white/10 bg-slate-950 md:block">
      <p class="border-b border-white/10 px-4 py-5 font-semibold">Portfolio CMS</p><AdminSidebar />
    </aside>
    <main id="admin-main" tabindex="-1" class="min-w-0 px-4 py-6 sm:px-6 md:ml-56 md:py-8">
      <RouterView v-slot="{ Component }"><component :is="Component" :key="$route.path" /></RouterView>
    </main>
    <AdminFeedback />
  </div>
</template>
