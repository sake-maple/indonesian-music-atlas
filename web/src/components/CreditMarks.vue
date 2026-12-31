<script setup lang="ts">
import type { Twin } from '../lib/credits.ts';

/** What to know before trusting a credit. twin: another name on this record for the same person, or maybe the same person. */
defineProps<{ unverified?: boolean; edition?: number | null; twin?: Twin }>();
</script>

<template>
  {{ ' ' }}<span v-if="unverified" class="unsure-tag">Unverified</span>
  <span v-if="edition" class="unsure-tag">From the {{ edition }} edition</span>
  <span v-if="twin" class="twin"
    >{{ twin.alias ? 'Also known as' : 'Possible duplicate of' }}
    <a :href="`#/artist/${twin.id}`">{{ twin.name }}</a></span
  >
</template>
