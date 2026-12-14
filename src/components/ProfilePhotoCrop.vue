<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

const props = defineProps<{ source: string; original?: File; maxBytes: number }>();
const emit = defineEmits<{ close: []; select: [file: File] }>();

const dialog = ref<HTMLDialogElement | null>(null);
const photo = ref<HTMLImageElement | null>(null);
const dimensions = ref<{ width: number; height: number }>();
const center = ref({ x: 0, y: 0 });
const zoom = ref(1);
const exporting = ref(false);
const error = ref("");
let drag: { id: number; x: number; y: number; pixelsPerPoint: number } | undefined;

const crop = computed(() => {
  if (!dimensions.value) return;
  const { width, height } = dimensions.value;
  const size = Math.max(1, Math.floor(Math.min(width, height) / zoom.value));
  const x = Math.round(clamp(center.value.x - size / 2, 0, width - size));
  const y = Math.round(clamp(center.value.y - size / 2, 0, height - size));
  return { x, y, size, width, height };
});
const photoStyle = computed(() => {
  if (!crop.value) return;
  const { x, y, size, width, height } = crop.value;
  return {
    width: `${width / size * 100}%`,
    height: `${height / size * 100}%`,
    left: `${-x / size * 100}%`,
    top: `${-y / size * 100}%`,
  };
});

onMounted(() => dialog.value?.showModal());

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function reset() {
  if (!dimensions.value) return;
  zoom.value = 1;
  center.value = { x: dimensions.value.width / 2, y: dimensions.value.height / 2 };
  error.value = "";
}

function loadPhoto() {
  if (!photo.value) return;
  dimensions.value = { width: photo.value.naturalWidth, height: photo.value.naturalHeight };
  reset();
}

function move(x: number, y: number) {
  if (!crop.value || exporting.value) return;
  const { size, width, height } = crop.value;
  center.value = {
    x: clamp(center.value.x + x, size / 2, width - size / 2),
    y: clamp(center.value.y + y, size / 2, height - size / 2),
  };
}

function startDrag(event: PointerEvent) {
  if (!crop.value || exporting.value || drag || event.button !== 0) return;
  const frame = event.currentTarget as HTMLElement;
  frame.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pixelsPerPoint: crop.value.size / frame.clientWidth };
}

function dragPhoto(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return;
  move((drag.x - event.clientX) * drag.pixelsPerPoint, (drag.y - event.clientY) * drag.pixelsPerPoint);
  drag.x = event.clientX;
  drag.y = event.clientY;
}

function stopDrag(event: PointerEvent) {
  if (drag?.id === event.pointerId) drag = undefined;
}

function adjustZoom() {
  move(0, 0);
  error.value = "";
}

function close() {
  if (!exporting.value) emit("close");
}

async function applyCrop() {
  if (!crop.value || !photo.value || exporting.value) return;
  const { x, y, size } = crop.value;
  const canvas = document.createElement("canvas");
  exporting.value = true;
  error.value = "";
  try {
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error();
    context.drawImage(photo.value, x, y, size, size, 0, 0, size, size);
    const format = props.original?.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, 0.92));
    if (!result) throw new Error();
    if (result.size > props.maxBytes) {
      error.value = "This crop is larger than 5 MB. Zoom in to select a smaller area.";
      return;
    }
    const extension = result.type === "image/jpeg" ? "jpg" : "png";
    emit("select", new File([result], `profile-photo.${extension}`, { type: result.type }));
  } catch {
    error.value = "The crop could not be created. Try zooming in or choosing another photo.";
  } finally {
    canvas.width = canvas.height = 1;
    exporting.value = false;
  }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="photo-crop-title" class="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-white/15 bg-slate-900 p-5 text-white backdrop:bg-black/75" @cancel.prevent="close">
    <div class="space-y-4">
      <h2 id="photo-crop-title" class="section-title">Crop profile photo</h2>
      <div v-show="crop" class="space-y-3">
        <p id="photo-crop-help" class="text-sm text-slate-300">Drag the photo or use the arrow keys to reposition it.</p>
        <div class="relative mx-auto aspect-square w-full max-w-72 touch-none overflow-hidden rounded-lg border border-white/15 bg-slate-950 cursor-grab active:cursor-grabbing" role="group" tabindex="0" aria-label="Position profile photo" aria-describedby="photo-crop-help"
          @pointerdown="startDrag" @pointermove="dragPhoto" @lostpointercapture="stopDrag"
          @keydown.left.prevent="move(10, 0)" @keydown.right.prevent="move(-10, 0)" @keydown.up.prevent="move(0, 10)" @keydown.down.prevent="move(0, -10)">
          <img ref="photo" :src="source" :style="photoStyle" crossorigin="anonymous" alt="" draggable="false" class="pointer-events-none absolute max-w-none" @load="loadPhoto" @error="error = 'This photo could not be opened. Choose a photo from your device.'" />
        </div>
        <label class="field-label">Zoom
          <input v-model.number="zoom" type="range" min="1" max="5" step="0.01" :disabled="exporting" class="w-full accent-cyan-300" @input="adjustZoom" />
        </label>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p v-if="crop" class="text-sm text-slate-300">Original {{ crop.width }} × {{ crop.height }} px · Crop {{ crop.size }} × {{ crop.size }} px</p>
          <button type="button" class="text-action" :disabled="exporting" @click="reset">Reset</button>
        </div>
      </div>
      <p v-if="!crop && !error" role="status" class="text-slate-300">Opening photo…</p>
      <p v-if="error" role="alert" class="text-rose-200">{{ error }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" autofocus class="button-secondary" :disabled="exporting" @click="close">Cancel</button>
        <button v-if="original" type="button" class="button-secondary" :disabled="!crop || exporting" @click="emit('select', original)">Use original</button>
        <button type="button" class="button-primary" :disabled="!crop || exporting" @click="applyCrop">{{ exporting ? 'Preparing crop…' : 'Use crop' }}</button>
      </div>
    </div>
  </dialog>
</template>
