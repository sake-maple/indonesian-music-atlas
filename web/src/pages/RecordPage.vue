<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import EditionTape from '../components/EditionTape.vue';
import SongTable from '../components/SongTable.vue';
import TagLinks from '../components/TagLinks.vue';
import type { Credit, ReleaseDetail } from '../lib/api.ts';
import { editions, linkRoles, listen, medium, roles, songs, twins } from '../lib/credits.ts';
import { titleSize } from '../lib/words.ts';
import { graph, key, words } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ release: ReleaseDetail }>();
const table = useTemplateRef('table');

const people = computed(() => {
  const grouped = new Map<string, Credit[]>();
  for (const c of props.release.credits) {
    if (c.kind === 'main' && !c.artistId) continue; // "Various"
    const person = String(c.artistId ?? c.name);
    grouped.set(person, [...(grouped.get(person) ?? []), c]);
  }
  return [...grouped.values()];
});
const songList = computed(() => songs(props.release));
const songCount = computed(() => songList.value.filter((s) => !s.heading).length);
const everyone = computed(() =>
  (graph.value?.byKey.get(key({ type: 'release', id: props.release.id }))?.links ?? []).flatMap((e) =>
    e.link ? [{ id: e.artist.id, name: e.artist.name, link: e.link }] : [],
  ),
);
/** Credited on another version of this record, but not from a later year on. Those are on the tape below. */
const elsewhere = computed(() => {
  const here = new Set(props.release.credits.map((c) => c.artistId));
  return everyone.value.filter((p) => !p.link.edition && !here.has(p.id));
});
/** Everybody on the page from top to bottom, to say where one person has two names. */
const doubles = computed(() =>
  twins(
    props.release.sameAs,
    [
      ...people.value.flatMap(([c]) => (c!.artistId ? [{ id: c!.artistId, name: c!.name ?? c!.creditedAs }] : [])),
      ...elsewhere.value,
      ...editions(props.release, everyone.value).flatMap((e) => e.people),
    ]
      .filter((p, i, all) => all.findIndex((o) => o.id === p.id) === i)
      .map(({ id, name }) => ({ id, name })),
  ),
);
const listening = computed(() =>
  listen(props.release.credits.find((c) => c.kind === 'main' && c.artistId)?.name ?? '', props.release.title),
);
</script>

<template>
  <article :key="release.id">
    <div class="card">
      <div class="spine" aria-hidden="true">
        <b>{{ release.title }}</b><span>{{ release.labels[0]?.name }}</span>
      </div>
      <section class="front">
        <b v-if="release.year" class="year">{{ release.year }}</b>
        <h2 :style="{ '--size': `${titleSize(release.title)}px` }">{{ release.title }}</h2>
        <p>
          {{ [release.country, release.formats.join(' + ')].filter(Boolean).join(' · ') }}<br />
          <template v-for="(l, i) in release.labels" :key="i"
            >{{ i ? ', ' : words.record.label }}<a v-if="l.id" :href="local(`/label/${l.id}`)">{{ l.name }}</a
            ><template v-else>{{ l.name }}</template
            >{{ l.catalogNumber === 'none' ? '' : ` ${l.catalogNumber}` }}</template
          >
          <template v-if="release.studios.length"><br />{{ words.record.recordedAt }}</template>
          <template v-for="(s, i) in release.studios" :key="s.id"
            >{{ i ? ', ' : '' }}<a v-if="s.records > 1" :href="local(`/studio/${s.id}`)">{{ s.name }}</a
            ><template v-else>{{ s.name }}</template></template
          >
        </p>
        <nav class="row" :aria-label="words.listen">
          <a v-for="s in listening" :key="s.name" class="go" :href="s.url" target="_blank" rel="noopener">{{
            words.searchOn(s.name)
          }}</a>
          <button v-if="songCount" class="go" @click="table?.go()">
            {{ words.record.see(songCount) }}
          </button>
        </nav>
        <TagLinks :aria-label="words.record.tags" :genres="release.genres" :styles="release.styles" />
        <p>
          <a :href="`https://www.discogs.com/release/${release.id}`" target="_blank" rel="noopener">{{
            words.discogs
          }}</a>
        </p>
      </section>
      <section class="credited">
        <h2>{{ words.record.onThis(medium(release.formats), release.year) }}</h2>
        <ul v-if="people.length">
          <li v-for="c in people" :key="c[0]!.artistId ?? c[0]!.name">
            <a v-if="c[0]!.artistId" :href="local(`/artist/${c[0]!.artistId}`)">{{ c[0]!.name }}</a><b v-else>{{
              c[0]!.name
            }}</b>
            <CreditMarks :unverified="c.every((x) => !x.verified)" :twin="doubles.get(c[0]!.artistId ?? 0)" />
            <span class="small">{{ roles(c, words) }}</span>
          </li>
        </ul>
        <p v-else>{{ words.record.none }}</p>
        <template v-if="elsewhere.length">
          <h2>{{ words.record.elsewhere }}</h2>
          <ul>
            <li v-for="p in elsewhere" :key="p.id">
              <a :href="local(`/artist/${p.id}`)">{{ p.name }}</a>
              <CreditMarks :unverified="!p.link.verified" :twin="doubles.get(p.id)" />
              <span class="small">{{ linkRoles(p.link, Infinity, words) }}</span>
            </li>
          </ul>
        </template>
      </section>
    </div>
    <EditionTape
      v-if="release.versions.length"
      :release="release"
      :editions="editions(release, everyone)"
      :doubles="doubles"
    />
    <div v-if="songList.length" class="tracks">
      <SongTable ref="table" :songs="songList" :pages="release.songPages" />
    </div>
  </article>
</template>

<style>
.card {
  display: grid;
}

.spine {
  display: none;
}

.front {
  padding: 18px 16px;
  background: var(--night);
  color: #fff;
}

.front .year {
  font: 900 40px/1 var(--big);
  color: #ffb3cf;
}

.front h2 {
  font-size: calc(var(--size) * 0.62);
  line-height: 0.9;
  margin: 8px 0 14px;
}

.front p {
  margin: 0 0 12px;
  font-size: 17px;
  overflow-wrap: break-word;
}

.front p a {
  font-weight: 700;
}

.front .go ~ .go {
  background: #fff;
}

.front .tags {
  margin: 16px 0;
}

.front .tags a:hover {
  background: #fff;
  border-color: #fff;
  color: #1c1358;
}

.front :focus-visible {
  outline-color: #fff;
}

.credited {
  padding: 18px 16px 24px;
  background: var(--card);
  border-radius: 0 0 6px 6px;
}

.panel :is(.credited, .tracks) h2 {
  font-size: 34px;
  margin: 0 0 10px;
}

.credited ul {
  list-style: none;
  margin: 0 0 24px;
  padding: 0;
  columns: 300px 2;
  column-gap: 32px;
}

.credited li {
  break-inside: avoid;
  padding: 9px 0;
  border-bottom: 2px solid var(--line);
  overflow-wrap: break-word;
}

.credited :is(li > a, li > b) {
  font-size: 19px;
  font-weight: 800;
  text-decoration-thickness: 1.5px;
}

.credited li .small {
  display: block;
}

.tracks {
  margin-top: 28px;
  padding: 16px 16px 12px;
  background: var(--card);
  border-radius: 6px;
}

.front,
.credited {
  transform-origin: top;
  animation: unfold 0.4s ease-out backwards;
}

.credited {
  animation-delay: 0.18s;
}

@keyframes unfold {
  from {
    transform: perspective(1400px) rotateX(-88deg);
  }
}

@media (min-width: 860px) {
  .card {
    grid-template-columns: 340px minmax(0, 1fr);
  }

  .front {
    padding: 26px 28px;
  }

  .front .year {
    font-size: 60px;
  }

  .front h2 {
    font-size: calc(var(--size) * 0.8);
  }

  .front {
    border-radius: 6px 0 0 6px;
  }

  .credited {
    padding: 26px 30px;
    border-radius: 0 0 6px 0;
  }

  .tracks {
    padding: 22px 28px;
  }

  .front,
  .credited {
    transform-origin: left;
    animation-name: unfold-side;
  }

  @keyframes unfold-side {
    from {
      transform: perspective(1600px) rotateY(88deg);
    }
  }
}

@media (min-width: 1180px) {
  .card {
    grid-template-columns: 76px 420px minmax(0, 1fr);
    min-height: 520px;
  }

  .spine {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    box-sizing: border-box;
    height: 0;
    min-height: 100%;
    padding: 22px 0;
    writing-mode: vertical-rl;
    background: var(--hot);
    color: #1c1358;
    font-weight: 800;
    border-radius: 6px 0 0 6px;
    white-space: nowrap;
    overflow: hidden;
  }

  .spine b {
    font: 900 46px/1 var(--big);
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .spine span {
    flex: none;
    max-width: 40%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .front {
    border-radius: 0;
  }

  .front h2 {
    font-size: var(--size);
  }
}
</style>
