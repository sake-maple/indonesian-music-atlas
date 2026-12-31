// Draws the whole map on a canvas: thousands of dots are too many for SVG. The positions come worked out from the server.
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import { radius, type Whole } from '../../../src/whole.ts';

/** This many of the biggest acts are orange, always try to show their name, and are in the index. */
export const BIG = 36;
const ACROSS = 8,
  DOWN = 6;
const bounds = (acts: Whole['acts']) => {
  const xs = acts.map((a) => a[3]),
    ys = acts.map((a) => a[4]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
};
/** Says which square of the map an act is in, like the index of a street atlas: A1 is at the top left, H6 at the bottom right. */
export function square(acts: Whole['acts']) {
  const [x0, x1, y0, y1] = bounds(acts),
    nth = (v: number, from: number, to: number, n: number) =>
      Math.min(n - 1, Math.floor(((v - from) / (to - from || 1)) * n));
  return (a: Whole['acts'][number]) =>
    `${String.fromCharCode(65 + nth(a[3], x0, x1, ACROSS))}${nth(a[4], y0, y1, DOWN) + 1}`;
}

export function createWhole(el: HTMLCanvasElement, data: Whole, onOpen: (id: number) => void, first = 0) {
  const ctx = el.getContext('2d')!,
    near: number[][] = data.acts.map(() => []);
  for (const [a, b] of data.lines) {
    near[a]!.push(b);
    near[b]!.push(a);
  }
  const nth = (id: number) => (id ? data.acts.findIndex((a) => a[0] === id) : -1);
  let view = zoomIdentity,
    home = view,
    queued = 0,
    W = 0,
    H = 0;
  let chosen = nth(first),
    over = chosen; // over: the act that is lit up, which is the chosen one unless the pointer is on another
  // Drawing the lines is slow, so they are kept as a picture that moves with the map and is redrawn when it stops.
  const picture = document.createElement('canvas'),
    pen = picture.getContext('2d')!;
  let drawn: typeof view | undefined,
    moving = 0;
  const [x0, x1, y0, y1] = bounds(data.acts),
    big = data.acts.slice(0, BIG).map((_, i) => i);
  const size = (i: number) => Math.max(i < BIG ? 3.5 : 0.9, radius(data.acts[i]![2]) * view.k);

  function drawLines(at: [number, number][]) {
    const scale = devicePixelRatio || 1;
    picture.width = el.width;
    picture.height = el.height; // also clears it
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.strokeStyle = '#ffb3cf';
    pen.lineWidth = Math.min(1.2, 0.5 + view.k / 3);
    for (const [a, b] of data.lines) {
      // one by one: a single shape with every line took 0.7 s in Firefox
      const [x, y] = at[a]!,
        [u, v] = at[b]!;
      if (Math.max(x, u) < 0 || Math.max(y, v) < 0 || Math.min(x, u) > W || Math.min(y, v) > H) continue;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(u, v);
      pen.stroke();
    }
    drawn = view;
  }

  function draw() {
    queued = 0;
    const scale = devicePixelRatio || 1,
      { acts } = data;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const at = acts.map((a) => view.apply([a[3], a[4]]));
    const stroke = (pairs: Iterable<[number, number]>, style: string, width: number) => {
      ctx.beginPath();
      for (const [a, b] of pairs) {
        ctx.moveTo(...at[a]!);
        ctx.lineTo(...at[b]!);
      }
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const fill = (which: Iterable<number>, style: string, extra = 0) => {
      ctx.beginPath();
      for (const i of which) {
        const [x, y] = at[i]!,
          r = size(i) + extra;
        if (x < -r || y < -r || x > W + r || y > H + r) continue;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 7);
      }
      ctx.fillStyle = style;
      ctx.fill();
    };
    const all = acts.map((_, i) => i),
      hot = over < 0 ? [] : [over, ...near[over]!];
    if (!drawn || (!moving && drawn !== view)) drawLines(at);
    const by = view.k / drawn!.k;
    ctx.globalAlpha = over < 0 ? 0.2 : 0.08;
    ctx.drawImage(picture, view.x - drawn!.x * by, view.y - drawn!.y * by, W * by, H * by);
    ctx.globalAlpha = 1;
    drawGrid();
    fill(
      all.filter((i) => !acts[i]![5]),
      'rgba(255,255,255,.4)',
    );
    fill(
      all.filter((i) => acts[i]![5]),
      over < 0 ? '#ffb3cf' : 'rgba(255,179,207,.5)',
    );
    fill(big, '#1c1358', 1.5);
    fill(big, over < 0 ? '#ff7a3d' : 'rgba(255,122,61,.5)');
    if (over >= 0) {
      stroke(
        near[over]!.map((b) => [over, b]),
        '#ff7a3d',
        2,
      );
      fill(hot, '#ff7a3d', 2);
      fill(hot, '#fff');
    }

    // Names: the act under the pointer, then the ones with the most records, wherever there is room.
    const boxes = drawEdge(),
      edge = boxes.length;
    const large = (over < 0 ? all : hot).filter((i) => size(i) > 6); // names don't cover these. The others are dimmed when an act is lit up
    ctx.font = '700 14px "Sofia Sans","Trebuchet MS",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = getComputedStyle(el).backgroundColor;
    ctx.fillStyle = '#fff';
    const most = Math.round(Math.min(90, (W * H) / 9000));
    for (const i of new Set([...hot, ...all])) {
      if (boxes.length - edge >= most) break;
      const [x, y] = at[i]!,
        a = acts[i]!,
        r = size(i),
        focus = i === over;
      if (x < 0 || y < 0 || x > W || y > H) continue;
      if (!hot.includes(i) && (over >= 0 || (r < 3 && i >= BIG))) continue;
      const name = a[1].length > 28 ? `${a[1].slice(0, 26).trim()}…` : a[1],
        w = name.length * 6.9 + 6,
        inside = r > 18 && w < r * 3.2, // on its own dot, where it hardly touches another
        top = inside ? y - 8 : y + r + 3;
      const box = [x - w / 2, top, x + w / 2, top + 16] as [number, number, number, number];
      if (
        !focus &&
        (box[0] < 0 ||
          box[2] > W ||
          boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) ||
          // The biggest acts always need their name, and zoomed in there is a large dot everywhere.
          (!inside &&
            (over >= 0 || i >= BIG) &&
            large.some((j) => {
              const [lx, ly] = at[j]!,
                lr = size(j);
              return j !== i && box[0] < lx + lr && box[2] > lx - lr && box[1] < ly + lr && box[3] > ly - lr;
            })))
      )
        continue;
      boxes.push(box);
      ctx.strokeText(name, x, top + 12);
      ctx.fillText(name, x, top + 12);
    }
  }
  /** The lines move with the map. The letters and numbers stay in view, like on the edge of a page. */
  const GRID = 'rgba(255,255,255,.28)';
  function drawGrid() {
    const [left, top] = view.apply([x0, y0]),
      [right, bottom] = view.apply([x1, y1]);
    ctx.beginPath();
    for (let i = 0; i <= ACROSS; i++) {
      const x = left + ((right - left) * i) / ACROSS;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let i = 0; i <= DOWN; i++) {
      const y = top + ((bottom - top) * i) / DOWN;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  function drawEdge(): [number, number, number, number][] {
    const [left, top] = view.apply([x0, y0]),
      [right, bottom] = view.apply([x1, y1]),
      boxes: [number, number, number, number][] = [];
    ctx.font = '900 22px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = getComputedStyle(el).backgroundColor;
    ctx.fillStyle = '#fff';
    const write = (text: string, x: number, y: number) => {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
      boxes.push([x - 9, y - 18, x + 9, y + 4]);
    };
    /** The middle of the part of a square that is in view, or nothing if that part is too small. */
    const middle = (from: number, step: number, i: number, end: number) => {
      const a = Math.max(30, from + step * i),
        b = Math.min(end, from + step * (i + 1));
      return b - a < 16 ? null : (a + b) / 2;
    };
    for (let i = 0; i < ACROSS; i++) {
      const x = middle(left, (right - left) / ACROSS, i, W);
      if (x) write(String.fromCharCode(65 + i), x, Math.max(22, top - 8));
    }
    for (let i = 0; i < DOWN; i++) {
      const y = middle(top, (bottom - top) / DOWN, i, H);
      if (y) write(String(i + 1), Math.max(14, left - 14), y + 8);
    }
    return boxes;
  }
  const paint = () => {
    if (!queued) queued = requestAnimationFrame(draw);
  };

  /** The closest act within reach of a finger or pointer. */
  function find(ev: MouseEvent, reach: number) {
    const box = el.getBoundingClientRect(),
      x = ev.clientX - box.left,
      y = ev.clientY - box.top;
    let best = -1,
      least = Infinity;
    data.acts.forEach((a, i) => {
      const gap = Math.hypot(view.applyX(a[3]) - x, view.applyY(a[4]) - y) - size(i);
      if (gap < reach && gap < least) {
        best = i;
        least = gap;
      }
    });
    return best;
  }

  // On a small screen or zoomed in, the wheel is for the page, and Ctrl and the wheel for the map.
  const roomy = matchMedia('(min-width:860px)');
  const forMap = (ev: MouseEvent) => !ev.button && (ev.type === 'wheel' ? roomy.matches || ev.ctrlKey : !ev.ctrlKey);
  const zoomer = d3zoom<HTMLCanvasElement, unknown>()
    .filter(forMap)
    .on('zoom', (ev) => {
      view = ev.transform;
      paint();
      clearTimeout(moving);
      moving = window.setTimeout(() => {
        moving = 0;
        paint();
      }, 120);
    });
  select(el)
    .call(zoomer)
    .on('dblclick.zoom', null)
    .on('pointermove', (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse' || ev.buttons) return;
      const i = find(ev, 6),
        lit = i < 0 ? chosen : i;
      el.style.cursor = i < 0 ? 'grab' : 'pointer';
      if (lit !== over) {
        over = lit;
        paint();
      }
    })
    .on('pointerleave', () => {
      over = chosen;
      paint();
    })
    .on('click', (ev: MouseEvent) => {
      const i = find(ev, 14);
      if (i >= 0) onOpen(data.acts[i]![0]);
    });

  function fit() {
    W = el.clientWidth;
    H = el.clientHeight;
    if (!W || !H) return;
    const scale = devicePixelRatio || 1;
    el.width = W * scale;
    el.height = H * scale;
    const [left, top, rest] = [30, 32, 10]; // room for the letters and numbers
    const k = Math.min((W - left - rest) / (x1 - x0), (H - top - rest) / (y1 - y0));
    zoomer.scaleExtent([k / 2, 4]);
    home = zoomIdentity
      .translate((W + left - rest) / 2 - (k * (x0 + x1)) / 2, (H + top - rest) / 2 - (k * (y0 + y1)) / 2)
      .scale(k);
    select(el).call(zoomer.transform, home);
    drawn = undefined;
    draw();
  }
  const resize = new ResizeObserver(fit);
  resize.observe(el);
  void Promise.all(
    ['700 14px "Sofia Sans"', '900 22px "Sofia Sans Extra Condensed"'].map((f) => document.fonts.load(f)),
  ).then(paint, () => {}); // a canvas doesn't redraw itself when a font arrives
  const time = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 300);
  const go = () => select(el).transition().duration(time());
  const where = (i: number) => {
    const a = data.acts[i];
    return a && view.apply([a[3], a[4]]);
  };
  const inView = ([x, y]: [number, number]) => x > 0 && y > 0 && x < W && y < H;
  /** Lights up an act, and brings it into view if it isn't. */
  function light(i: number) {
    over = i;
    const at = where(i);
    if (at && W && !inView(at)) go().call(zoomer.translateTo, data.acts[i]![3], data.acts[i]![4]);
    paint();
  }
  return {
    /** Lights up an act for a moment. 0 goes back to the chosen one. */
    point(id: number) {
      light(id ? nth(id) : chosen);
    },
    /** Keeps an act lit up. 0 is nobody, and shows the whole map again. */
    choose(id: number) {
      light((chosen = nth(id)));
      if (!id) go().call(zoomer.transform, home);
    },
    /** Around the act that is lit up, or it would slide out of view. */
    zoom(by: number) {
      const at = where(over);
      go().call(zoomer.scaleBy, by, at && inView(at) ? at : undefined);
    },
    /** Moves the view a quarter of its size. */
    move(x: number, y: number) {
      go().call(zoomer.translateBy, (-x * W) / 4 / view.k, (-y * H) / 4 / view.k);
    },
    stop() {
      resize.disconnect();
      cancelAnimationFrame(queued);
      clearTimeout(moving);
    },
  };
}
