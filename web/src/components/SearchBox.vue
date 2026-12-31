<script setup lang="ts">
import { ComboboxAnchor, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxRoot } from 'reka-ui';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import type { Hit } from '../lib/api.ts';
import { useSearch } from '../state/search.ts';

defineOptions({ inheritAttrs: false }); // they belong on the input
/** `name` is what the box holds until somebody types in it, and isn't searched for. The results are links, so they can open in a new tab. */
const props = defineProps<{ name?: string; artistsOnly?: boolean; to: (hit: Hit) => string; none: string }>();
const emit = defineEmits<{ pick: [hit: Hit] }>();

const { q, found, failed, search, clear } = useSearch(props.artistsOnly);
const typing = ref(false);
const text = computed(() => (typing.value || q.value ? q.value : props.name ?? ''));
const list = useTemplateRef('list');
watch(found, async () => { await nextTick(); list.value?.highlightFirstItem?.(); }); // so Enter opens it
/** Leaving the box shows its new name, closes a phone's keyboard, and lets the page move the focus to what was opened. */
function pick(hit: Hit) { emit('pick', hit); (document.activeElement as HTMLElement | null)?.blur(); }
</script>

<template>
  <ComboboxRoot ref="list" class="search" :open="!!found" :model-value="null" ignore-filter :reset-search-term-on-blur="false" @update:open="$event || clear()">
    <ComboboxAnchor as-child>
      <ComboboxInput v-bind="$attrs" type="search" maxlength="100" :model-value="text" :display-value="() => ''" @update:model-value="typing && (q = $event)" @focus="typing = true" @blur="typing = false" @keydown.esc="clear()" />
    </ComboboxAnchor>
    <ComboboxContent class="hits">
      <ComboboxItem v-for="h in found" :key="`${h.type}-${h.id ?? h.name}`" as="a" :href="to(h)" :value="h" @select="pick(h)">
        <span>{{ h.name }}</span><span class="kind">{{ h.kind }}</span>
      </ComboboxItem>
      <div v-if="failed" class="row" role="alert">Search isn't answering. <button class="go alt" @mousedown.prevent @click="search()">Try again</button></div>
      <p v-else-if="!found?.length" role="status">{{ none }}</p>
    </ComboboxContent>
  </ComboboxRoot>
</template>

<style>
.search {
  position: relative;
}

input[type="search"] {
  width: 100%;
  height: 48px;
  border: 2px solid var(--ink);
  border-radius: 5px;
  background: var(--card);
  padding: 0 12px;
  font-size: 17px;
  font-weight: 600;
  color: var(--ink);
}

input[type="search"]::placeholder {
  color: var(--soft);
  opacity: 1;
}

/* Leaves the whole box for the name. */
input[type="search"]:not(:focus)::-webkit-search-cancel-button {
  display: none;
}

.hits {
  position: absolute;
  z-index: 3;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  max-height: min(480px, 60vh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px;
  border: 2px solid var(--ink);
  border-radius: 5px;
  background: var(--card);
  color: var(--ink);
  animation: drop 0.16s ease-out;
}

.hits > a {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 3px;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
}

.hits [data-highlighted] {
  background: var(--hot);
  color: #1c1358;
}

.hits .kind {
  flex: none;
  font-size: 14px;
  font-weight: 400;
}

.hits .kind::first-letter {
  text-transform: uppercase;
}

.hits > :is(p, .row) {
  margin: 8px 10px;
}

@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}
</style>
