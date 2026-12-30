<script setup lang="ts">
/** What to know before trusting a credit. */
defineProps<{ unverified?: boolean; edition?: number | null }>();
</script>

<template>
  {{ ' ' }}<span v-if="unverified" class="unsure-tag">Unverified</span>
  <span v-if="edition" class="unsure-tag">From the {{ edition }} edition</span>
</template>
