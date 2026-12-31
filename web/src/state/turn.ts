// The way from one page to the next. What you click on becomes the top of the new page, and Back puts it in its place again.
const inView = (el: Element | null | undefined): el is HTMLElement => {
  const box = el?.getBoundingClientRect();
  return !!box?.width && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
};
/** The picture that goes with a link to this address, such as a record's cassette. A link that is only text has none. */
function picture(panel: HTMLElement, hash: string): HTMLElement | undefined {
  for (const a of panel.querySelectorAll('a')) {
    if (a.getAttribute('href') !== hash) continue;
    const el = a.matches('.tales a, .rack a, .chart thead a, .sung a')
      ? a
      : a.matches('.cover .go')
        ? a.closest('.cover')
        : a.matches('.stop')
          ? a.nextElementSibling
          : a.querySelector('.tape, .shelf b');
    if (inView(el)) return el;
  }
  return undefined;
}
const CARD = '.front, .cover';
const top = (panel: HTMLElement) => {
  const el = panel.querySelector<HTMLElement>(`${CARD}, .opening h2`);
  return inView(el) ? el : undefined;
};

/** Skips to the end of what a page does when it opens. Reels keep turning, and tape that is drawn by scrolling still is. */
export function settle(el: HTMLElement, subtree = true) {
  for (const a of el.getAnimations({ subtree }))
    if (a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
}

/** Changes the page with a transition. change: puts the new page on the screen, and says whether you have been there before. */
export async function turn(
  panel: HTMLElement,
  from: string,
  to: string,
  change: () => Promise<{ back: boolean } | undefined>,
) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  const clicked = picture(panel, to),
    old = clicked ?? top(panel);
  let next: HTMLElement | undefined, result: { back: boolean } | undefined;
  if (old) old.style.viewTransitionName = 'card';
  const move = document.startViewTransition(async () => {
    result = await change();
    if (old) old.style.viewTransitionName = '';
    if (!result) return;
    document.documentElement.classList.toggle('back', result.back);
    const start = top(panel);
    next = clicked ? start : (picture(panel, from) ?? (old?.matches(CARD) && start?.matches(CARD) ? start : undefined));
    if (!old || !next) return;
    settle(next, false);
    next.style.viewTransitionName = 'card';
  });
  move.ready.catch(() => {}); // a newer click, or a hidden tab
  void move.finished.catch(() => {}).then(() => next?.style.removeProperty('view-transition-name'));
  await move.updateCallbackDone;
  return result;
}
