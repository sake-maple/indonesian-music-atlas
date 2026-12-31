<script setup lang="ts">
/** Names with commas. One without a profile in the atlas is plain text. */
defineProps<{ list: { id?: number | null; artistId?: number | null; name?: string }[] }>();
</script>

<template>
  <template v-for="(n, i) in list" :key="i"
    >{{ i ? ', ' : ''
    }}<a v-if="n.artistId ?? n.id" class="name" :href="`#/artist/${n.artistId ?? n.id}`">{{ n.name }}</a
    ><template v-else>{{ n.name }}</template></template
  >
</template>
