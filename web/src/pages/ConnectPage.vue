<script setup lang="ts">
import { computed } from 'vue';
import RouteTape from '../components/RouteTape.vue';
import TroubleNote from '../components/TroubleNote.vue';
import SearchBox from '../components/SearchBox.vue';
import type { Hit, Step } from '../lib/api.ts';
import { count } from '../lib/words.ts';
import { from, local, open, routeLink, skip, to } from '../state/address.ts';
import { hops, names, problem, searching, steps } from '../state/atlas.ts';

const boxes = computed(() =>
  (
    [
      ['from', 'From', from.value],
      ['to', 'To', to.value],
    ] as const
  ).map(([side, label, id]) => ({ side, label, name: names.get(id) ?? '' })),
);
const pickLink = (side: 'from' | 'to', h: Hit) =>
  side === 'from' ? routeLink(Number(h.id), to.value) : routeLink(from.value, Number(h.id));
const found = computed(() => !searching.value && !problem.value && !!hops.value.length);
/** Without a route, the reels still show the two names. */
const stops = computed<Step[]>(() =>
  found.value
    ? steps.value!
    : boxes.value.map((b, i) => ({ type: 'artist', id: i ? to.value : from.value, name: b.name, year: null })),
);
</script>

<template>
  <div class="deck">
    <div class="pick">
      <div v-for="b in boxes" :key="b.side" :class="b.side">
        <label :for="`box-${b.side}`">{{ b.label }}</label>
        <SearchBox
          :id="`box-${b.side}`"
          :name="b.name"
          :placeholder="b.name || 'Type a name'"
          artists-only
          :to="(h) => pickLink(b.side, h)"
          none="Nobody by that name in the atlas."
          @pick="(h) => names.set(Number(h.id), h.name)"
        />
      </div>
      <button class="swap" aria-label="Swap the two names" @click="open(routeLink(to, from))">
        <svg
          width="24"
          height="24"
          viewBox="0 0 22 22"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 7h15M14 3l4 4-4 4M19 15H4M8 11l-4 4 4 4" />
        </svg>
      </button>
      <b class="total" aria-hidden="true">{{ found ? count(hops.length, 'step') : '' }}</b>
    </div>
    <div class="say" aria-live="polite">
      <p v-if="searching">Winding the tape…</p>
      <TroubleNote v-else-if="problem" :text="problem" />
      <p v-else-if="!from || !to || from === to">Pick two different names to see how they connect.</p>
      <template v-else-if="steps && !steps.length">
        <h2>No route yet</h2>
        <p>
          {{
            skip
              ? 'Without compilations, these two never meet. Untick “Skip compilations” to look again.'
              : 'Nothing in the atlas links these two.'
          }}
        </p>
      </template>
      <h2 v-else-if="found" class="unseen">
        {{ stops[0]!.name }} to {{ stops.at(-1)!.name }} in {{ count(hops.length, 'step') }}
      </h2>
    </div>
    <RouteTape
      :key="`${found}-${stops.map((s) => s.id)}`"
      :stops="stops"
      :hops="found ? hops : []"
      :turning="searching"
    />
  </div>
  <label class="check"
    ><input type="checkbox" :checked="skip" @change="open(routeLink(from, to, !skip))" />Skip compilations, so routes
    run through people</label
  >
  <a v-if="found" class="wonder" :href="local('/how-it-was-built')">How does this search work?</a>
</template>

<style>
.deck {
  position: relative;
  padding: 12px 12px 8px;
  background: var(--night);
  border-radius: 0 0 22px 22px;
}

.pick {
  position: relative;
  z-index: 3;
  display: grid;
  gap: 8px;
  padding: 8px 12px 12px;
  border-radius: 6px;
  background: var(--card);
}

.pick label {
  display: block;
  padding-bottom: 2px;
  font-size: 15px;
  font-weight: 800;
}

.pick .from label {
  padding-right: 60px;
}

.swap {
  position: absolute;
  right: 12px;
  top: calc(50% - 11px);
  display: grid;
  place-items: center;
  width: 48px;
  height: 44px;
  border: 0;
  border-radius: 5px;
  background: var(--night);
  color: #fff;
}

.pick .to {
  margin-top: 14px;
}

.swap svg {
  transform: rotate(90deg);
  transition: transform 0.3s var(--spring);
}

.swap:hover svg {
  transform: rotate(270deg);
}

.total {
  display: none;
  font: 900 50px/48px var(--big);
  white-space: nowrap;
}

.say {
  color: #fff;
}

.say > :not(.unseen) {
  margin: 18px 4px 0;
  text-align: center;
}

.say > p {
  font-size: 19px;
  text-wrap: balance;
}

.check {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  font-weight: 700;
}

.check input {
  flex: none;
  width: 24px;
  height: 24px;
  margin: 0;
  accent-color: var(--hott);
}

.wonder {
  display: inline-block;
  padding: 10px 0;
  font-weight: 700;
}

@media (min-width: 860px) {
  .deck {
    padding: 24px 28px 10px;
    border-radius: 6px 0 26px 26px;
  }

  .pick {
    grid-template-columns: minmax(0, 1fr) 48px minmax(0, 1fr) auto;
    gap: 14px;
    align-items: end;
    padding: 12px 18px 16px;
  }

  .pick .from label {
    padding-right: 0;
  }

  .pick .to {
    grid-area: 1/3;
    margin: 0;
  }

  .swap {
    position: static;
    grid-area: 1/2;
    height: 48px;
  }

  .swap svg {
    transform: none;
  }

  .swap:hover svg {
    transform: rotate(180deg);
  }

  .total {
    display: block;
    min-width: 130px;
    text-align: right;
  }

  .deck .route.short {
    margin: 0 -28px;
  }
}

@media (min-width: 1180px) {
  .say > :not(.unseen) {
    position: absolute;
    left: 0;
    right: 0;
    top: 265px;
    margin: 0 auto;
    max-width: 310px;
  }

  .say > h2 + p:not(.unseen) {
    top: 310px;
  }
}
</style>
