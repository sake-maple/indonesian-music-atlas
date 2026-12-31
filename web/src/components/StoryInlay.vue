<script setup lang="ts">
// A story as a cassette's card: its words on the dark front, and its chart beside them. For the opening page and every story.
import type { Graph } from '../map/graph.ts';
import StoryChart from './StoryChart.vue';

defineProps<{ title: string; graph: Graph }>();
</script>

<template>
  <div class="inlay">
    <section class="cover">
      <h2>{{ title }}</h2>
      <slot />
    </section>
    <div class="sheet"><StoryChart :graph="graph" /></div>
  </div>
</template>

<style>
.inlay {
  display: grid;
  background: var(--card);
  border-radius: 0 0 6px 6px;
}

.cover {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 16px;
  background: var(--night);
  color: #fff;
}

.panel .cover h2 {
  margin: 0;
  font-size: 52px;
  line-height: 0.92;
}

.cover p {
  margin: 0;
  font-size: 17px;
}

.cover .row {
  margin: 0;
}

.cover .go.alt {
  background: #fff;
  color: #1c1358;
}

.cover :focus-visible {
  outline-color: #fff;
}

/* The space is around the chart, not its margin: Firefox would take that off its width twice. */
.sheet {
  padding: 0 10px 10px 14px;
}

@media (min-width: 860px) {
  .inlay {
    border-radius: 6px 0 6px 6px;
  }

  .cover {
    padding: 26px 28px 28px;
    border-radius: 6px 0 0;
  }

  .panel .cover h2 {
    font-size: 88px;
  }

  .cover p {
    font-size: 19px;
    line-height: 1.4;
  }

  .sheet {
    padding: 0 20px 16px;
  }
}

@media (min-width: 1180px) {
  .inlay {
    grid-template-columns: var(--front, 350px) minmax(0, 1fr);
  }

  .cover {
    border-radius: 6px 0 0 6px;
  }
}
</style>
