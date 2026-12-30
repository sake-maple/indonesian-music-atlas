<script setup lang="ts">
import type { Hit } from '../lib/api.ts';

defineProps<{ hits: Hit[]; failed: boolean; to: (hit: Hit) => string; none: string }>();
defineEmits<{ pick: [hit: Hit]; retry: [] }>();
</script>

<template>
  <div class="list">
    <a v-for="h in hits" :key="`${h.type}-${h.id ?? h.name}`" :href="to(h)" @click="$emit('pick', h)"><div>{{ h.name }}</div><span class="kind">{{ h.kind }}</span></a>
    <div v-if="failed" class="row" role="alert">Search isn't answering. <button class="go alt" @mousedown.prevent @click="$emit('retry')">Try again</button></div>
    <p v-else-if="!hits.length" role="status">{{ none }}</p>
  </div>
</template>
