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
    <li v-if="graph.nodes.some((n) => n.type === 'record')"><i class="tape"></i>Record</li>
    <li><i class="dot"></i>Band or act</li>
    <li v-if="graph.nodes.some((n) => n.type === 'person')"><i class="dot person"></i>Other person</li>
    <li v-if="graph.edges.some((e) => !e.link && !e.near)"><i class="member"></i>Band member</li>
    <li v-if="graph.edges.some((e) => e.near)"><i class="near"></i>Share a record or a person, in any year</li>
    <li v-if="edition"><i class="year">{{ edition }}</i>Credited from that later edition</li>
  </ul>
</template>

<style>
.key{color:#fff;background:var(--night);list-style:none;display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:8px 16px 14px;font-size:14px;font-weight:600}
.key li{display:flex;align-items:center;gap:7px}
.key i{flex:none;font-style:normal}
.key .tape{width:22px;height:15px;border-radius:2px;background:radial-gradient(circle at 6px 10px,#1c1358 2.5px,#0000 3px),radial-gradient(circle at 16px 10px,#1c1358 2.5px,#0000 3px),linear-gradient(#fff,#fff) 50% 2px/16px 4px no-repeat #ff7a3d}
.key .dot{width:14px;height:14px;border-radius:50%;background:#ffb3cf}
.key .person{width:9px;height:9px;background:#c9bdf0}
.key .member{width:22px;border-top:3px dotted #ffb3cf}
.key .near{width:22px;border-top:2px solid #ffb3cf}
.key .year{color:#ff9a6b;border-bottom:2px solid #ff9a6b;line-height:1.1}
@media(max-width:859.9px){.key.extra{display:none}}
@media(min-width:860px){
.key{grid-area:3/1;z-index:1;align-self:end;justify-self:start;background:none;padding:0 24px 20px;gap:4px 20px;pointer-events:none}
.key.extra{max-width:calc(100% - 330px)}}
@media(min-width:860px) and (max-width:1319.9px){.key.extra{max-width:none;padding-bottom:72px}} /* above the buttons */
</style>
