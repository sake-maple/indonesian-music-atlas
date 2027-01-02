<script setup lang="ts">
import { local } from '../state/address.ts';

/** Names with commas. One without a profile in the atlas is plain text. */
defineProps<{ list: { id?: number | null; artistId?: number | null; name?: string }[] }>();
</script>

<template>
  <template v-for="(n, i) in list" :key="i"
    >{{ i ? ', ' : ''
    }}<a v-if="n.artistId ?? n.id" class="name" :href="local(`/artist/${n.artistId ?? n.id}`)">{{ n.name }}</a
    ><template v-else>{{ n.name }}</template></template
  >
</template>
