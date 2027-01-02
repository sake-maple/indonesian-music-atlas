<script setup lang="ts">
import { onUnmounted, ref, shallowRef, watch } from 'vue';
import type { Pairs } from '../lib/api.ts';
import { count } from '../lib/words.ts';
import { getPairs } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ pairs: Pairs }>();
const list = shallowRef(props.pairs),
  name = ref(''),
  trouble = ref('');
/** Reads the list again for the name typed, or adds the next part to it. */
async function more(before?: Pairs) {
  const typed = name.value;
  let next = before,
    error = '';
  try {
    const part = await getPairs(typed, before?.pairs.length);
    next = { total: part.total, pairs: [...(before?.pairs ?? []), ...part.pairs] };
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  // Leave it if something newer is there: another name, or the same part from a double click.
  if (typed !== name.value || (before && before !== list.value)) return;
  trouble.value = error;
  if (next) list.value = next;
}
let timer = 0;
watch(name, () => {
  clearTimeout(timer);
  timer = window.setTimeout(more, 150);
});
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <header class="opening">
    <h2>Possible duplicates</h2>
    <p>
      These profiles may be the same person, or just have similar names. The atlas keeps them apart until someone
      confirms it. If you know, suggest the fix on Discogs, and it will show here after a later monthly update.
    </p>
  </header>
  <section class="leaf twins">
    <label>Find a name in this list<input v-model="name" type="search" autocomplete="off" maxlength="100" /></label>
    <p class="small" role="status">
      {{
        trouble ||
        (list.total
          ? `${count(list.total, 'pair')}. Profiles on the same record come first.`
          : name.trim()
            ? 'No pair with that name.'
            : 'None right now.')
      }}
    </p>
    <ul class="rows">
      <li v-for="p in list.pairs" :key="`${p.a.id}-${p.b.id}`">
        <a :href="local(`/artist/${p.a.id}`)">{{ p.a.name }}</a> and
        <a :href="local(`/artist/${p.b.id}`)">{{ p.b.name }}</a>
        <span class="small"
          >{{ p.reason }} · On Discogs:
          <a :href="`https://www.discogs.com/artist/${p.a.id}`" target="_blank" rel="noopener">{{ p.a.id }}</a>,
          <a :href="`https://www.discogs.com/artist/${p.b.id}`" target="_blank" rel="noopener">{{ p.b.id }}</a></span
        >
      </li>
    </ul>
    <button v-if="list.pairs.length < list.total" class="go alt" @click="more(list)">
      Show more ({{ list.pairs.length }} of {{ list.total }})
    </button>
  </section>
</template>

<style>
.twins label {
  display: block;
  max-width: 480px;
}

.twins .rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  column-gap: 32px;
}
</style>
