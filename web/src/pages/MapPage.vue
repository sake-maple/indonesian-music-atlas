<script setup lang="ts">
import { computed } from 'vue';
import type { Whole } from '../../../src/whole.ts';
import SearchBox from '../components/SearchBox.vue';
import { count } from '../lib/words.ts';
import { BIG, square } from '../map/whole.ts';
import { chosen, pointed } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ whole: Whole }>();
type Act = Whole['acts'][number];
const MOST = 12;
const at = computed(() => square(props.whole.acts));
const ids = computed(() => new Set(props.whole.acts.map((a) => a[0])));
const index = computed(() => props.whole.acts.slice(0, BIG).sort((a, b) => a[1].localeCompare(b[1])));
/** The acts at the other end of the chosen act's lines, the ones with the most records first. */
const linked = computed(() => {
  const { acts, lines } = props.whole,
    me = chosen.value ? acts.indexOf(chosen.value) : -1;
  return lines
    .filter((l) => l.includes(me))
    .map(([a, b]) => (a === me ? b : a))
    .sort((a, b) => a - b)
    .map((i): Act => acts[i]!);
});
const lists = computed(() =>
  [
    { name: 'Linked to', acts: linked.value.slice(0, MOST) },
    { name: 'Index', acts: index.value },
  ].filter((l) => l.acts.length),
);
</script>

<template>
  <section class="index">
    <label for="find-act">Find an act on the map</label>
    <SearchBox
      id="find-act"
      :key="chosen?.[0]"
      :name="chosen?.[1]"
      artists-only
      :only="(h) => ids.has(Number(h.id))"
      :to="(h) => local(`/map/${Number(h.id)}`)"
      none="No act by that name."
      note="Only acts with a record of their own are on the map. Find everyone else in the search at the top."
      placeholder="For example God Bless"
    />
    <template v-if="chosen">
      <h2>{{ chosen[1] }}</h2>
      <p>
        <b>{{ at(chosen) }}</b> on the map · {{ count(chosen[2], 'record') }}
      </p>
      <div class="row">
        <a class="go" :href="local(`/artist/${chosen[0]}`)">Open {{ chosen[1] }}</a>
        <a class="go alt" :href="local('/map')">Whole map</a>
      </div>
      <p v-if="!linked.length" class="small">Nothing links this act to another one yet.</p>
    </template>
    <template v-else>
      <h2>{{ whole.acts.length.toLocaleString('en') }} acts</h2>
      <p>
        {{ whole.connected.toLocaleString('en') }} of them connect through the records and people they share. The outer
        grooves are everyone else. A bigger dot is on more records. Zoom in for more names.
      </p>
    </template>
    <template v-for="l in lists" :key="l.name">
      <h2>{{ l.name }}</h2>
      <p v-if="l.name === 'Index'" class="small">
        The {{ index.length }} acts on the most records, in orange on the map, and the square to look in.
      </p>
      <p v-else class="small">
        {{ linked.length > MOST ? `The ${MOST} on the most records, of ${linked.length}. ` : '' }}They share a record or
        a person. The map draws only the strongest links.
      </p>
      <ul>
        <li v-for="a in l.acts" :key="a[0]">
          <a
            :href="local(`/map/${a[0]}`)"
            @pointerenter="
              (e) => {
                if (e.pointerType === 'mouse') pointed = a[0];
              }
            "
            @pointerleave="pointed = 0"
            @focus="pointed = a[0]"
            @blur="pointed = 0"
            ><span>{{ a[1] }}</span
            ><b>{{ at(a) }}</b></a
          >
        </li>
      </ul>
    </template>
  </section>
</template>

<style>
.index label {
  display: block;
  font-weight: 700;
}

.index .row + h2 {
  margin-top: 26px;
}

.index .search + h2 {
  margin-top: 18px;
  font-size: 64px;
  line-height: 0.92;
}

.index ul {
  list-style: none;
  margin: 0 0 20px;
  padding: 0;
  columns: 2;
  column-gap: 20px;
}

.index li {
  break-inside: avoid;
  border-top: 1px solid var(--line);
}

.index a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
}

.index a:hover {
  text-decoration: underline;
}

.index a span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.index b {
  flex: none;
  color: var(--hott);
}

@media (max-width: 859.9px) {
  .index a {
    min-height: 44px;
  }
}
</style>
