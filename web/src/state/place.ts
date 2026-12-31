// Where you were on every page of this visit, so Back, Forward and a reload return you there.
import { ref } from 'vue';

interface Place {
  panel: number;
  page: number;
  kept: string;
}
const SAVED = 'places';
const read = (): [string, Place][] => {
  try {
    return JSON.parse(sessionStorage.getItem(SAVED) ?? '[]');
  } catch {
    return [];
  }
};
const places = new Map(read());

/** What is chosen on the page that is open, such as "main" for only the records of a main artist. */
export const kept = ref('');

/** The page in the browser's history. A new one gets a key, and an old one still has it. */
function entry(): string {
  if (!history.state?.place) history.replaceState({ ...history.state, place: `${Date.now()}-${Math.random()}` }, '');
  return history.state.place;
}

let open = ''; // the page on the screen, which can still be the old one while the next one loads
export function leave(panel: HTMLElement | null) {
  if (open) places.set(open, { panel: panel?.scrollTop ?? 0, page: scrollY, kept: kept.value });
}
/** Remembers the page as open, and returns where you were on it, or nothing if it's new. */
export function arrive(): Place | undefined {
  open = entry();
  const place = places.get(open);
  kept.value = place?.kept ?? '';
  return place;
}

history.scrollRestoration = 'manual'; // the browser would scroll before the page has its content
export const saveOnExit = (panel: () => HTMLElement | null) =>
  addEventListener('pagehide', () => {
    leave(panel());
    try {
      sessionStorage.setItem(SAVED, JSON.stringify([...places].slice(-100)));
    } catch {
      /* no room, or not allowed */
    }
  });
