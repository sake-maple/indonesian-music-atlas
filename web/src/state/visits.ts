// Counts page views and measures how fast pages are, for Analytics and Speed Insights on Vercel. Neither uses cookies.
import { inject, pageview } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { watch } from 'vue';
import { translate } from '../lib/language.ts';
import { kindOf } from '../lib/pages.ts';
import { at } from './address.ts';

export function countVisits() {
  const address = () => translate(at.value.path, at.value.lang);
  // By hand, because the script can't know that /artist/7 and /artist/8 are one kind of page.
  inject({ disableAutoTrack: true });
  const speed = injectSpeedInsights({ route: kindOf(address()) });
  watch(
    address,
    (path) => {
      speed?.setRoute(kindOf(path));
      pageview({ route: kindOf(path), path });
    },
    { immediate: true },
  );
}
