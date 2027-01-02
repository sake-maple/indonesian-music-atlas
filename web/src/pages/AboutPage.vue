<script setup lang="ts">
import { connectLink, local } from '../state/address.ts';
import { words } from '../state/atlas.ts';
</script>

<template>
  <header class="opening">
    <h2>{{ words.aboutPage.title }}</h2>
    <p>
      {{ words.aboutPage.intro }}
    </p>
  </header>
  <div class="leaf">
    <section>
      <p>
        {{ words.aboutPage.by[0]
        }}<a class="name" href="https://github.com/sake-maple" target="_blank" rel="me noopener">「ＲＩＣＫ」</a
        >{{ words.aboutPage.by[1] }}
      </p>
      <h2>{{ words.aboutPage.ways }}</h2>
      <ul class="rows">
        <li>
          <a :href="local('/')">{{ words.explore }}</a><span class="small">{{ words.aboutPage.explore }}</span>
        </li>
        <li>
          <a :href="connectLink">{{ words.connect }}</a><span class="small">{{ words.cards.connect }}</span>
        </li>
        <li>
          <a :href="local('/stories')">{{ words.stories }}</a><span class="small">{{ words.cards.stories }}</span>
        </li>
        <li>
          <a :href="local('/map')">{{ words.map }}</a><span class="small">{{ words.aboutPage.map }}</span>
        </li>
      </ul>
    </section>
    <section>
      <h2>{{ words.aboutPage.made }}</h2>
      <p>
        {{ words.aboutPage.credits }}
      </p>
      <p>
        {{ words.aboutPage.site }}
      </p>
      <p>
        {{ words.aboutPage.visits }}
      </p>
      <p class="row">
        <a class="go" :href="local('/how-it-was-built')">{{ words.built }}</a>
        <a class="go alt" :href="local('/contact')">{{ words.contact }}</a>
      </p>
      <h2>{{ words.aboutPage.wrong }}</h2>
      <p>
        {{ words.aboutPage.fix }}
      </p>
    </section>
  </div>
</template>
