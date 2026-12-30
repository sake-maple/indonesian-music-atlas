<script setup lang="ts">
import { computed } from 'vue';
import type { Graph } from '../map/graph.ts';
import { connecting } from '../state/address.ts';
import { opened } from '../state/atlas.ts';

const props = defineProps<{ graph: Graph }>();
const edition = computed(() => props.graph.edges.find((e) => e.link?.edition)?.link!.edition);
</script>

<template>
  <ul class="key" :class="{ extra: opened || connecting }" aria-label="What the map shows">
    <li v-if="graph.nodes.some((n) => n.type === 'record')"><i class="disc"></i>Record</li>
    <li><i class="dot"></i>Band or act</li>
    <li v-if="graph.nodes.some((n) => n.type === 'person')"><i class="dot person"></i>Other person</li>
    <li v-if="graph.edges.some((e) => !e.link && !e.near)"><i class="member"></i>Band member</li>
    <li v-if="graph.edges.some((e) => e.near)"><i class="near"></i>Share a record or a person, in any year</li>
    <li v-if="edition"><i class="year">{{ edition }}</i>Credited from that later edition</li>
  </ul>
</template>
