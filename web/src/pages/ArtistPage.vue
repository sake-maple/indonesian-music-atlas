<script setup lang="ts">
import { computed, type Ref } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import NameLinks from '../components/NameLinks.vue';
import type { ArtistDetail, Credit } from '../lib/api.ts';
import { listen, part, PARTS, roles, type Part } from '../lib/credits.ts';
import { titleSize } from '../lib/words.ts';
import { from, local, routeLink, to } from '../state/address.ts';
import { between, graph, words } from '../state/atlas.ts';
import { kept } from '../state/place.ts';

const props = defineProps<{ artist: ArtistDetail }>();

/** Versions of one album become one entry, with the title and year of the album: a reissue credit doesn't make a record look new. */
const works = computed(() => {
  const grouped = new Map<number, { id: number; title: string; year: number | null; credits: Credit[] }>();
  for (const r of props.artist.releases) {
    const id = r.albumId,
      known = grouped.get(id),
      album = graph.value?.byKey.get(`r${id}`);
    grouped.set(id, {
      id,
      title: album?.name ?? r.title,
      year: album?.year ?? known?.year ?? r.year,
      credits: [...(known?.credits ?? []), ...r.credits],
    });
  }
  return [...grouped.values()]
    .map((w) => ({ ...w, part: part(w.credits), edition: between(`a${props.artist.id}`, `r${w.id}`)?.link?.edition }))
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title));
});
const years = computed(() => {
  const all = works.value.flatMap((w) => w.year ?? []);
  return all.length ? [...new Set([all[0], all.at(-1)])].join('–') : '';
});
const kinds = computed(() =>
  PARTS.map((name) => ({ name, records: works.value.filter((w) => w.part === name).length })).filter((k) => k.records),
);
const only = kept as Ref<Part | ''>; // show just these records. Back finds them the same way
const showing = computed(() => kinds.value.find((k) => k.name === only.value)?.records);
const decades = computed(() => {
  const found = new Map<string, typeof works.value>();
  for (const w of works.value)
    if (!only.value || w.part === only.value) {
      const name = w.year ? words.value.decade(Math.floor(w.year / 10) * 10) : words.value.noYear;
      found.set(name, [...(found.get(name) ?? []), w]);
    }
  return [...found];
});
/** Nothing for people who are only credited, such as designers: nobody can listen to them. */
const listening = computed(() =>
  props.artist.releases.some((r) => r.credits.some((c) => c.kind !== 'credit')) ? listen(props.artist.name) : [],
);
</script>

<template>
  <article :key="artist.id" class="card act">
    <section class="front">
      <b v-if="years" class="year">{{ years }}</b>
      <h2 :style="{ '--size': `${titleSize(artist.name)}px` }">{{ artist.name }}</h2>
      <p v-if="artist.memberOf.length">{{ words.memberOf }} <NameLinks :list="artist.memberOf" /></p>
      <p v-if="artist.members.length">{{ words.members }} <NameLinks :list="artist.members" /></p>
      <p v-if="artist.alsoKnownAs.length">{{ words.alias }} <NameLinks :list="artist.alsoKnownAs" /></p>
      <p v-if="artist.otherProfiles.length">{{ words.profiles }} {{ artist.otherProfiles.join(', ') }}</p>
      <div class="row">
        <a class="go" :href="routeLink(artist.id, to === artist.id ? from : to)">{{ words.startHere }}</a>
        <a class="go" :href="routeLink(from === artist.id ? to : from, artist.id)">{{ words.endHere }}</a>
        <a v-if="works.some((w) => w.part === 'main')" class="go" :href="local(`/map/${artist.id}`)">{{
          words.onMap
        }}</a>
      </div>
      <nav v-if="listening.length" class="tags" :aria-label="words.listen">
        <a v-for="s in listening" :key="s.name" :href="s.url" target="_blank" rel="noopener">{{
          words.searchOn(s.name)
        }}</a>
      </nav>
      <p v-for="d in artist.possibleDuplicates" :key="d.id">
        <span class="unsure-tag">{{ words.duplicate }}</span> {{ words.of }}
        <a :href="local(`/artist/${d.id}`)">{{ d.name }}</a>: {{ words.reason(d.reason) }}.
        <a :href="local('/duplicates')">{{ words.fix }}</a>
      </p>
      <p>
        <a :href="`https://www.discogs.com/artist/${artist.id}`" target="_blank" rel="noopener">{{ words.discogs }}</a>
      </p>
    </section>
    <section class="credited wall">
      <h2 aria-live="polite">
        {{ showing ? words.showing(showing, words.records(works.length)) : words.records(works.length) }}
      </h2>
      <div v-if="kinds.length > 1" class="kinds" role="group" :aria-label="words.only">
        <button
          v-for="k in kinds"
          :key="k.name"
          :class="k.name"
          :aria-pressed="only === k.name"
          @click="only = only === k.name ? '' : k.name"
        >
          <i></i>{{ words.parts[k.name] }} <b>{{ k.records }}</b>
        </button>
      </div>
      <template v-for="[name, list] in decades" :key="name">
        <h3>{{ name }}</h3>
        <ol>
          <li v-for="(w, i) in list" :key="w.id" :class="w.part" :style="{ '--i': Math.min(i, 24) }">
            <a :href="local(`/release/${w.id}`)"
              ><i class="tape">{{ w.year ?? '?' }}</i
              >{{ w.title }}</a
            >
            <CreditMarks :unverified="w.credits.every((c) => !c.verified)" :edition="w.edition" />
            <span class="small" :title="roles(w.credits, words)">{{ roles(w.credits, words) }}</span>
          </li>
        </ol>
      </template>
    </section>
  </article>
</template>

<style>
/* Only the front unfolds here. This sheet can be thousands of pixels long, and its records come in one by one. */
.act .credited.wall {
  animation: none;
}

.wall h3 {
  font: 900 30px/1 var(--big);
  margin: 22px 0 10px;
}

.wall .main {
  --c: var(--hot);
}

.wall .track {
  --c: #00735c;
}

.wall .credit {
  --c: light-dark(#1c1358, #4a3d9c);
}

.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.kinds button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 13px;
  border: 2px solid var(--ink);
  border-radius: 5px;
  background: none;
  font-size: 15px;
  font-weight: 700;
}

.kinds i {
  width: 20px;
  height: 14px;
  border-radius: 3px;
  background: var(--c);
  outline: 1.5px solid currentcolor;
}

.kinds :is(button:hover, [aria-pressed='true']) {
  background: var(--ink);
  color: var(--card);
}

.wall ol {
  list-style: none;
  margin: 0;
  padding: 0;
}

.credited.wall li {
  position: relative;
  min-height: 64px;
  padding: 0 0 14px 88px;
  border: 0;
  animation: pop 0.3s var(--spring) backwards;
  animation-delay: calc(0.3s + var(--i) * 14ms);
}

.credited.wall li > a {
  font-size: 17px;
  line-height: 1.25;
}

/* A cassette: the year on its label, and two hubs that turn when you point at it. */
.wall .tape {
  position: absolute;
  left: 0;
  top: 0;
  width: 74px;
  aspect-ratio: 1.48;
  padding-top: 5px;
  border-radius: 5px;
  text-align: center;
  font: 900 19px/20px var(--big);
  color: #1c1358;
  background: linear-gradient(#fff, #fff) 50% 13%/84% 40% no-repeat var(--c);
  transition: transform 0.22s var(--spring);
}

.wall .tape::before,
.wall .tape::after {
  content: '';
  position: absolute;
  left: 18%;
  bottom: 10%;
  width: 20%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 2px solid #0d0830;
  background: repeating-conic-gradient(#fff 0 30deg, #1c1358 0 60deg);
  outline: 1px solid #ffffff59;
}

.wall .tape::after {
  left: 62%;
}

.wall a:focus-visible .tape::before,
.wall a:focus-visible .tape::after {
  animation: wind 1.2s linear infinite;
}

@media (hover: hover) {
  .wall a:hover .tape {
    transform: translateY(-6px) rotate(-1.5deg);
  }

  .wall a:hover .tape::before,
  .wall a:hover .tape::after {
    animation: wind 1.2s linear infinite;
  }
}

@media (min-width: 860px) {
  .card.act {
    grid-template-columns: 340px minmax(0, 1fr);
    align-items: start;
  }

  .act .front {
    border-radius: 6px 0 0 6px;
  }

  .wall ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
    gap: 20px 16px;
  }

  .credited.wall li {
    padding: 0;
  }

  .wall .tape {
    position: relative;
    display: inline-block;
    width: 100%;
    margin-bottom: 8px;
    padding-top: 9%;
    border-radius: 7px;
    font-size: 30px;
    line-height: 1.05;
  }

  .credited.wall li .small {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }

  .wall li > a {
    display: block;
  }
}

/* The name stays beside its records. */
@media (min-width: 860px) and (min-height: 640px) {
  .act .front {
    position: sticky;
    top: 0;
  }
}

@media (min-width: 1180px) {
  .card.act {
    grid-template-columns: 420px minmax(0, 1fr);
  }

  .act .front {
    padding-bottom: 40px;
  }
}
</style>
