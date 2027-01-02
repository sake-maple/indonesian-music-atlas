// "Surprise me": opens an act, record or song that nobody picked. The choice is made here, from a list that only changes once a month.
import { ref } from 'vue';
import { get, type Surprises } from '../lib/api.ts';
import { link, open } from './address.ts';
import { start } from './atlas.ts';

let all: Promise<Surprises> | undefined;
const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
export const choosing = ref(false);

export async function surprise() {
  if (choosing.value) return;
  choosing.value = true;
  const here = location.pathname;
  let from: Partial<Surprises>;
  try {
    from = await (all ??= get<Surprises>('/surprises'));
  } catch {
    all = undefined; // next time it may answer
    from = { artist: start.value?.starts.map((s) => s.id) };
  }
  choosing.value = false;
  if (location.pathname !== here) return; // another page was opened in the meantime
  // First the kind, or nearly every surprise would be a record.
  const kinds = Object.entries(from)
    .map(([type, ids]) => ids.map((id) => link({ type, id })).filter((path) => path !== here))
    .filter((paths) => paths.length);
  if (kinds.length) open(any(any(kinds)));
}
