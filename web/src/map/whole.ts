// Draws the whole map on a canvas: thousands of dots are too many for SVG. The positions come worked out from the server.
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import { radius, type Whole } from '../../../src/whole.ts';

export function createWhole(el: HTMLCanvasElement, data: Whole, onOpen: (id: number) => void) {
  const ctx = el.getContext('2d')!, near: number[][] = data.acts.map(() => []);
  for (const [a, b] of data.lines) { near[a]!.push(b); near[b]!.push(a); }
  let view = zoomIdentity, queued = 0, over = -1, W = 0, H = 0;
  // Drawing the lines is slow, so they are kept as a picture that moves with the map and is redrawn when it stops.
  const picture = document.createElement('canvas'), pen = picture.getContext('2d')!;
  let drawn: typeof view | undefined, moving = 0;
  const size = (records: number) => Math.max(0.9, radius(records) * view.k);

  function drawLines(at: [number, number][]) {
    const scale = devicePixelRatio || 1;
    picture.width = el.width; picture.height = el.height; // also clears it
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.strokeStyle = '#ffb3cf'; pen.lineWidth = Math.min(1.2, 0.5 + view.k / 3);
    for (const [a, b] of data.lines) { // one by one: a single shape with every line took 0.7 s in Firefox
      const [x, y] = at[a]!, [u, v] = at[b]!;
      if (Math.max(x, u) < 0 || Math.max(y, v) < 0 || Math.min(x, u) > W || Math.min(y, v) > H) continue;
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(u, v); pen.stroke();
    }
    drawn = view;
  }

  function draw() {
    queued = 0;
    const scale = devicePixelRatio || 1, { acts } = data;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const at = acts.map((a) => view.apply([a[3], a[4]]));
    const stroke = (pairs: Iterable<[number, number]>, style: string, width: number) => {
      ctx.beginPath();
      for (const [a, b] of pairs) { ctx.moveTo(...at[a]!); ctx.lineTo(...at[b]!); }
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke();
    };
    const fill = (which: Iterable<number>, style: string, extra = 0) => {
      ctx.beginPath();
      for (const i of which) {
        const [x, y] = at[i]!, r = size(acts[i]![2]) + extra;
        if (x < -r || y < -r || x > W + r || y > H + r) continue;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7);
      }
      ctx.fillStyle = style; ctx.fill();
    };
    const all = acts.map((_, i) => i), hot = over < 0 ? [] : [over, ...near[over]!];
    if (!drawn || (!moving && drawn !== view)) drawLines(at);
    const by = view.k / drawn!.k;
    ctx.globalAlpha = over < 0 ? 0.2 : 0.08;
    ctx.drawImage(picture, view.x - drawn!.x * by, view.y - drawn!.y * by, W * by, H * by);
    ctx.globalAlpha = 1;
    fill(all.filter((i) => !acts[i]![5]), 'rgba(255,255,255,.4)');
    fill(all.filter((i) => acts[i]![5]), over < 0 ? '#ffb3cf' : 'rgba(255,179,207,.5)');
    if (over >= 0) {
      stroke(near[over]!.map((b) => [over, b]), '#ff7a3d', 2);
      fill(hot, '#ff7a3d', 2);
      fill(hot, '#fff');
    }

    // Names: the act under the pointer, then the ones with the most records, wherever there is room.
    const boxes: [number, number, number, number][] = [];
    const large = all.filter((i) => size(acts[i]![2]) > 6); // names don't cover these
    ctx.font = '700 14px "Sofia Sans","Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4;
    ctx.strokeStyle = getComputedStyle(el).backgroundColor; ctx.fillStyle = '#fff';
    const most = Math.round(Math.min(90, (W * H) / 9000));
    for (const i of new Set([...hot, ...all])) {
      if (boxes.length >= most) break;
      const [x, y] = at[i]!, a = acts[i]!, r = size(a[2]), focus = i === over;
      if (x < 0 || y < 0 || x > W || y > H) continue;
      if (!hot.includes(i) && (over >= 0 || (r < 3 && i >= 40))) continue; // the 40 biggest always try
      const name = a[1].length > 28 ? `${a[1].slice(0, 26).trim()}…` : a[1], w = name.length * 6.9 + 6, top = y + r + 3;
      const box = [x - w / 2, top, x + w / 2, top + 16] as [number, number, number, number];
      if (!focus && (box[0] < 0 || box[2] > W || boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])
        || large.some((j) => { const [lx, ly] = at[j]!, lr = size(acts[j]![2]); return j !== i && box[0] < lx + lr && box[2] > lx - lr && box[1] < ly + lr && box[3] > ly - lr; }))) continue;
      boxes.push(box);
      ctx.strokeText(name, x, top + 12); ctx.fillText(name, x, top + 12);
    }
  }
  const paint = () => { if (!queued) queued = requestAnimationFrame(draw); };

  /** The closest act within reach of a finger or pointer. */
  function find(ev: MouseEvent, reach: number) {
    const box = el.getBoundingClientRect(), x = ev.clientX - box.left, y = ev.clientY - box.top;
    let best = -1, least = Infinity;
    data.acts.forEach((a, i) => {
      const gap = Math.hypot(view.applyX(a[3]) - x, view.applyY(a[4]) - y) - size(a[2]);
      if (gap < reach && gap < least) { best = i; least = gap; }
    });
    return best;
  }

  const zoomer = d3zoom<HTMLCanvasElement, unknown>().on('zoom', (ev) => {
    view = ev.transform; paint();
    clearTimeout(moving); moving = window.setTimeout(() => { moving = 0; paint(); }, 120);
  });
  select(el).call(zoomer).on('dblclick.zoom', null)
    .on('pointermove', (ev: PointerEvent) => { if (ev.pointerType !== 'mouse' || ev.buttons) return; const i = find(ev, 6); if (i !== over) { over = i; el.style.cursor = i < 0 ? 'grab' : 'pointer'; paint(); } })
    .on('pointerleave', () => { over = -1; paint(); })
    .on('click', (ev: MouseEvent) => { const i = find(ev, 14); if (i >= 0) onOpen(data.acts[i]![0]); });

  function fit() {
    W = el.clientWidth; H = el.clientHeight;
    if (!W || !H) return;
    const scale = devicePixelRatio || 1;
    el.width = W * scale; el.height = H * scale;
    const xs = data.acts.map((a) => a[3]), ys = data.acts.map((a) => a[4]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const room = H - Math.min(60, H * 0.2); // the buttons are at the bottom
    const k = Math.min(W / (x1 - x0), room / (y1 - y0)) * 0.94;
    zoomer.scaleExtent([k / 2, 4]);
    select(el).call(zoomer.transform, zoomIdentity.translate(W / 2 - (k * (x0 + x1)) / 2, room / 2 - (k * (y0 + y1)) / 2).scale(k));
    drawn = undefined;
    draw();
  }
  const resize = new ResizeObserver(fit);
  resize.observe(el);
  void document.fonts.load('700 14px "Sofia Sans"').then(paint, () => {}); // a canvas doesn't redraw itself when a font arrives
  return {
    zoom(by: number) {
      const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
      select(el).transition().duration(still ? 0 : 300).call(zoomer.scaleBy, by);
    },
    stop() { resize.disconnect(); cancelAnimationFrame(queued); clearTimeout(moving); },
  };
}
