import { ref, shallowRef, watch } from 'vue';
import { get, type Hit } from '../lib/api.ts';
import { at } from './address.ts';

/** One search box: what is typed, and what the atlas has by that name. */
export function useSearch(artistsOnly = false) {
  const q = ref(''),
    found = shallowRef<Hit[]>(),
    failed = ref(false);
  const answered = ref(''); // the text that found belongs to
  async function search() {
    const text = q.value;
    try {
      const { results } = await get<{ results: Hit[] }>(
        `/search?q=${encodeURIComponent(text)}&artistsOnly=${artistsOnly}`,
      );
      if (q.value === text) {
        answered.value = text;
        found.value = results;
        failed.value = false;
      }
    } catch {
      if (q.value === text) {
        answered.value = text;
        found.value = [];
        failed.value = true;
      }
    }
  }
  let timer = 0;
  watch(q, (text) => {
    clearTimeout(timer);
    if (!text.trim()) {
      found.value = undefined;
      return;
    }
    timer = window.setTimeout(search, 150);
  });
  const clear = () => {
    q.value = '';
  };
  watch(at, clear); // a result was opened
  return { q, found, answered, failed, search, clear };
}
