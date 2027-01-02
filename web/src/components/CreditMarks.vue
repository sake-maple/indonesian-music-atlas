<script setup lang="ts">
import type { Twin } from '../lib/credits.ts';
import { local } from '../state/address.ts';
import { words } from '../state/atlas.ts';

/** What to know before trusting a credit. twin: another name on this record for the same person, or maybe the same person. */
defineProps<{ unverified?: boolean; edition?: number | null; twin?: Twin }>();
</script>

<template>
  {{ ' ' }}<span v-if="unverified" class="unsure-tag">{{ words.unverified }}</span>
  <span v-if="edition" class="unsure-tag">{{ words.fromEdition(edition) }}</span>
  <span v-if="twin" class="twin"
    >{{ twin.alias ? words.alias : words.duplicateOf }} <a :href="local(`/artist/${twin.id}`)">{{ twin.name }}</a></span
  >
</template>
