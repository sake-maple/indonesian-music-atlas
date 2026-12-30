import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import type { Edge, Graph, Node } from './graph.ts';

export interface Dot extends SimulationNodeDatum { n: Node; r: number; x: number; y: number; sx: number; sy: number; label: string; from?: { x: number; y: number }; when?: number; side?: 'left' | 'right' | 'up' }
type Box = [number, number, number, number, string];
const RADIUS = { record: 24, band: 13, act: 13, person: 7 };
const SPOTS = [0.5, 0.55, 0.45, 0.6, 0.4, 0.65, 0.35, 0.7, 0.3, 0.75, 0.25, 0.8, 0.2]; // along a line, from the middle outwards
const RANK = { band: 1, record: 1.4, act: 2, person: 3 }; // whose name comes first when there isn't room for all

/** Moves dots off lines that aren't theirs, so nobody looks linked to a record they aren't on. The dot and the line each give way. */
function offLines(dots: Dot[], lines: [Dot, Dot][]) {
  for (const [a, b] of lines) {
    const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy || 1;
    for (const d of dots) {
      if (d === a || d === b) continue;
      const t = ((d.x - a.x) * dx + (d.y - a.y) * dy) / long;
      if (t <= 0 || t >= 1) continue;
      const x = d.x - a.x - t * dx, y = d.y - a.y - t * dy, away = Math.hypot(x, y), need = d.r + 8 - away;
      if (need <= 0) continue;
      const [ux, uy] = away > 0.01 ? [x / away, y / away] : [-dy / Math.sqrt(long), dx / Math.sqrt(long)], push = need / 2;
      d.x += ux * push; d.y += uy * push;
      a.x -= ux * push * (1 - t); a.y -= uy * push * (1 - t);
      b.x -= ux * push * t; b.y -= uy * push * t;
    }
  }
}

/** One record: its own credits on the left, those from later editions on the right. No line can pass behind anyone. False if it doesn't fit that shape. */
export function fan(dots: Dot[], edges: Edge[], record: string): boolean {
  const hub = dots.find((d) => d.n.key === record), late = new Set(edges.filter((e) => e.link?.edition).map((e) => e.artist.key));
  if (!hub || edges.length !== dots.length - 1 || edges.some((e) => e.to !== hub.n)) return false; // a band and its member, or more than one record
  const main = new Set(edges.filter((e) => e.link?.main).map((e) => e.artist.key));
  const people = dots.filter((d) => d !== hub).sort((a, b) => Number(main.has(b.n.key)) - Number(main.has(a.n.key)) || b.n.degree - a.n.degree || a.n.id - b.n.id);
  let left = people.filter((d) => !late.has(d.n.key)), right = people.filter((d) => late.has(d.n.key));
  if (!right.length || !left.length) { left = people.slice(0, Math.ceil(people.length / 2)); right = people.slice(left.length); }
  if (Math.max(left.length, right.length) > 14) return false;
  hub.x = hub.y = 0;
  for (const [list, side, x] of [[left, 'left', -230], [right, 'right', 230]] as const) list.forEach((d, i) => { d.x = x; d.y = (i - (list.length - 1) / 2) * 46; d.side = side; });
  return true;
}

/** A route from left to right, up and down so the names have room. A long one turns back on a second row. */
export function inSteps(dots: Dot[], route: string[]): boolean {
  const ROW = 8, at = new Map([...new Set(route)].map((key, i) => [key, i]));
  if (at.size < 2 || dots.some((d) => !at.has(d.n.key))) return false;
  for (const d of dots) {
    const i = at.get(d.n.key)!, row = Math.floor(i / ROW), down = i % 2;
    d.x = (row % 2 ? ROW - 1 - (i % ROW) : i % ROW) * 150; d.y = row * 330 + down * 150;
    if (!down) d.side = 'up';
  }
  return true;
}

/** Gives every dot a place. Dots with fx and fy stay where they are, and dots with a time stand from old to new. */
export function layOut(dots: Dot[], lines: [Dot, Dot][], wide: boolean, start?: { x: number; y: number }, tidy = true) {
  const simulation = forceSimulation(dots)
    .force('link', forceLink(lines.map(([source, target]) => ({ source, target }))).distance(dots.length < 300 ? 130 : 75).strength(0.35))
    .force('charge', forceManyBody<Dot>().strength((d) => (d.n.minor ? -60 : -420)))
    .force('x', forceX<Dot>((d) => d.when ?? start?.x ?? 0).strength((d) => (d.when === undefined ? (wide ? 0.05 : 0.1) : 0.5))).force('y', forceY(start?.y ?? 0).strength(wide ? 0.14 : 0.06))
    .force('collide', forceCollide<Dot>((d) => (d.n.minor ? d.r + 3 : d.r * 1.4 + 14)))
    .stop().tick(300);
  if (tidy) simulation.force('lines', () => offLines(dots, lines)).alpha(0.3).tick(120);
}

export function createMap(el: SVGSVGElement, onOpen: (n: Node) => void) {
  let hot = new Set<string>(), hotEdges = new Set<string>(), showAll = false, first = true, queued = 0, focus = '', placed = 0;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const svg = select(el);
  let dots: Dot[] = [], edges: Edge[] = [], dotOf = new Map<string, Dot>();
  let editions = svg.append('g').selectAll<SVGTextElement, Edge>('text');
  let lines = svg.append('g').selectAll<SVGLineElement, Edge>('line'), groups = svg.append('g').selectAll<SVGGElement, Dot>('g'), labels: SVGTextElement[] = [];

  const span = (v: number[]) => Math.max(...v) - Math.min(...v) || 1;
  /** Leaves space for names and the buttons, less of it when the map is short. */
  const room = () => { const W = el.clientWidth || 1, H = el.clientHeight || 1; return [W - 2 * (dots.some((d) => d.side === 'left') ? Math.min(210, W * 0.3) : Math.min(dots.some((d) => d.side) ? 125 : 70, W * 0.17)), H - Math.min(160, H * 0.4)] as const; };

  /** Lays out this part of the atlas. When growing, dots already on the map stay put and new ones appear around the focus. */
  function place(graph: Graph, grow: boolean, route: string[]) {
    if (graph.nodes.length === dotOf.size && graph.nodes.every((n) => dotOf.has(n.key))) return;
    const old = grow ? dotOf : new Map<string, Dot>(), start = old.get(focus);
    dots = graph.nodes.map((n, i) => {
      const d = { n, r: RADIUS[n.type], sx: 0, sy: 0, label: n.name.length > (route.length ? 36 : 28) ? `${n.name.slice(0, route.length ? 34 : 26).trim()}…` : n.name } as Dot;
      const was = old.get(n.key);
      if (was?.side) { d.x = was.x; d.y = was.y; d.from = { x: was.x, y: was.y }; } // the two columns of a record make way
      else if (was) { d.x = d.fx = was.x; d.y = d.fy = was.y; }
      else if (start) { d.x = start.x + 60 * Math.cos(i * 2.4); d.y = start.y + 60 * Math.sin(i * 2.4); }
      return d; // without x and y, d3 spreads the dots out itself
    });
    dotOf = new Map(dots.map((d) => [d.n.key, d]));
    edges = graph.edges;
    if (!(route.length ? inSteps(dots, route) : !old.size && fan(dots, edges, focus))) {
      // With nothing opened, the records stand in order of year, and people near theirs.
      const records = focus ? [] : dots.filter((d) => d.n.type === 'record').sort((a, b) => (a.n.year ?? 9999) - (b.n.year ?? 9999) || a.n.id - b.n.id);
      records.forEach((d, i) => { d.when = (i - (records.length - 1) / 2) * 190; });
      if (records.length) for (const d of dots) if (d.n.type !== 'record') { const own = d.n.links.flatMap((e) => dotOf.get(e.to.key)?.when ?? []); if (own.length) d.when = own.reduce((a, b) => a + b, 0) / own.length; }
      layOut(dots, edges.map((e) => [dotOf.get(e.artist.key)!, dotOf.get(e.to.key)!]), el.clientWidth > el.clientHeight, start);
    }
    // With nothing opened, the map fills the space. Stretching never brings a dot closer to a line.
    if (dots.length > 2 && !focus && !route.length) {
      const wide = span(dots.map((d) => d.x)), high = span(dots.map((d) => d.y)), [W, H] = room(), by = W / H / (wide / high);
      for (const d of dots) if (by > 1) d.x *= by; else d.y /= by;
    }
    // New dots slide out from the one that was clicked.
    const source = dotOf.get(focus);
    if (source) for (const d of dots) if (!old.has(d.n.key)) d.from = { x: source.x, y: source.y };
    placed = performance.now();

    svg.selectAll('*').remove();
    svg.classed('few', edges.length < 40);
    lines = svg.append('g').selectAll<SVGLineElement, Edge>('line').data(edges).join('line');
    editions = svg.append('g').selectAll<SVGTextElement, Edge>('text').data(edges.filter((e) => e.link?.edition)).join('text').attr('class', 'edition').attr('dy', 4).text((e) => e.link!.edition);
    groups = svg.append('g').selectAll<SVGGElement, Dot>('g').data(dots).join('g').on('click', (_ev, d) => onOpen(d.n));
    groups.each(function (d) {
      const g = select(this);
      g.append('title').text(d.n.name);
      const sym = g.append('g').attr('class', 'sym');
      const circle = (r: number, fill: string) => sym.append('circle').attr('r', r).attr('fill', fill);
      circle(24, 'transparent');
      if (d.n.type === 'record') {
        circle(24, '#120a09');
        for (const r of [20, 17, 14]) circle(r, 'none').attr('stroke', '#4a3a37').attr('stroke-width', 0.8);
        circle(11, '#fff');
        sym.append('text').attr('class', 'yr').attr('dy', 3).text(d.n.year ?? '?');
      } else circle(d.r, d.n.type === 'person' ? '#ffb7a8' : '#fff');
      circle(d.r + 4, 'none').attr('class', 'ring');
      g.append('text').attr('class', 'lab').text(d.label);
    });
    labels = groups.select<SVGTextElement>('.lab').nodes() as SVGTextElement[];
  }

  let view = zoomIdentity;
  const shown = (n: Node) => showAll || !n.minor || hot.has(n.key);

  function draw() {
    queued = 0;
    const k = Math.max(0.16, Math.min(1.35, view.k)), W = el.clientWidth, H = el.clientHeight, boxes: Box[] = [];
    const time = still.matches ? 1 : Math.min(1, (performance.now() - placed) / 600), left = (1 - time) ** 3; // share of the slide still to go
    for (const d of dots) {
      d.sx = view.applyX(d.x + ((d.from?.x ?? d.x) - d.x) * left); d.sy = view.applyY(d.y + ((d.from?.y ?? d.y) - d.y) * left);
      // Faded dots don't take label space away from the highlighted ones.
      if (shown(d.n) && (!hot.size || hot.has(d.n.key))) boxes.push([d.sx - d.r * k, d.sy - d.r * k, d.sx + d.r * k, d.sy + d.r * k, d.n.key]);
    }
    const state = (on: boolean) => (on ? ' on' : hot.size ? ' dim' : '');
    lines.each(function (e) {
      const a = dotOf.get(e.artist.key)!, b = dotOf.get(e.to.key)!;
      this.setAttribute('x1', String(a.sx)); this.setAttribute('y1', String(a.sy));
      this.setAttribute('x2', String(b.sx)); this.setAttribute('y2', String(b.sy));
      this.setAttribute('class', `edge${e.near ? ' near' : !e.link ? ' member' : e.link.verified ? '' : ' unsure'}${e.link?.edition ? ' late' : ''}${state(hotEdges.has(e.key))}`);
      this.style.display = shown(e.artist) && shown(e.to) ? '' : 'none';
    });
    groups.attr('transform', (d) => `translate(${d.sx},${d.sy})`).attr('class', (d) => `node${state(hot.has(d.n.key))}`).style('display', (d) => (shown(d.n) ? null : 'none'));
    groups.select('.sym').attr('transform', `scale(${k})`);

    // Place the most important labels first, and only where they cover nothing. On the whole map, band names may cover dots.
    const free = (b: Box, key: string, overDots: boolean) => b[0] > 2 && b[2] < W - 2 && b[1] > 2 && b[3] < H - 2 && !boxes.some((o) => o[4] !== key && !(overDots && !o[4].endsWith('_')) && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const rank = (d: Dot) => (d.n.key === focus ? -10 : 0) + (hot.has(d.n.key) ? 0 : 10) + RANK[d.n.type] - Math.min(d.n.degree, 50) / 100;
    dots.map((d, i) => [d, labels[i]!] as const).sort((a, b) => rank(a[0]) - rank(b[0])).forEach(([d, text]) => {
      const w = d.label.length * 6.9, r = d.r * k + (hot.has(d.n.key) ? 5 : 0);
      let at: [number, number] | null = null;
      if (shown(d.n) && (!hot.size || hot.has(d.n.key))) {
        const under = [0, r + 14], over = [0, -r - 5], right = [r + 6 + w / 2, 4], left = [-r - 6 - w / 2, 4];
        for (const [dx, dy] of (d.side === 'left' ? [left, under, over, right] : d.side === 'right' ? [right, under, over, left] : d.side === 'up' ? [over, under, right, left] : [under, over, right, left]) as [number, number][]) {
          const box: Box = [d.sx + dx - w / 2, d.sy + dy - 12, d.sx + dx + w / 2, d.sy + dy + 4, `${d.n.key}_`];
          if (free(box, d.n.key, !hot.size && d.n.type === 'band')) { at = [dx, dy]; boxes.push(box); break; }
        }
      }
      if (!at && (d.n.key === focus || (hot.has(d.n.key) && hot.size < 12))) { at = [0, r + 14]; boxes.push([d.sx - w / 2, d.sy + r + 2, d.sx + w / 2, d.sy + r + 18, `${d.n.key}_`]); } // always name the focus, and every stop on a short route
      text.style.display = at ? '' : 'none';
      if (at) { text.setAttribute('x', String(at[0])); text.setAttribute('y', String(at[1])); }
    });
    // The year on a line: this credit is from a later edition than the record's own year. Without it the credit would look original,
    // so it is always there: at the free spot nearest the middle of the line, or else where it covers least. Dots count more, because they would hide it.
    editions.each(function (e) {
      const a = dotOf.get(e.artist.key)!, b = dotOf.get(e.to.key)!;
      let best: Box | undefined, least = Infinity;
      if (shown(e.artist) && shown(e.to) && (!hot.size || hotEdges.has(e.key))) for (const t of SPOTS) {
        const x = a.sx + (b.sx - a.sx) * t, y = a.sy + (b.sy - a.sy) * t, box: Box = [x - 16, y - 8, x + 16, y + 8, `${e.key}_`];
        if (x < 16 || y < 8 || x > W - 16 || y > H - 8) continue;
        const covers = boxes.reduce((sum, o) => sum + (o[4].endsWith('_') ? 1 : 4) * Math.max(0, Math.min(box[2], o[2]) - Math.max(box[0], o[0])) * Math.max(0, Math.min(box[3], o[3]) - Math.max(box[1], o[1])), 0);
        if (covers < least) { best = box; least = covers; }
        if (!covers) break;
      }
      if (best) { boxes.push(best); this.setAttribute('x', String(best[0] + 16)); this.setAttribute('y', String(best[1] + 8)); }
      this.style.display = best ? '' : 'none';
    });
    if (left) paint();
  }
  const paint = () => { if (!queued) queued = requestAnimationFrame(draw); };
  // On a small screen the page scrolls, so one finger or the wheel is for the page. Two fingers, or Ctrl and the wheel, are for the map.
  const roomy = matchMedia('(min-width:860px)');
  const forMap = (ev: MouseEvent & Partial<TouchEvent>) => !ev.button && (ev.type === 'wheel' ? roomy.matches || ev.ctrlKey : !ev.ctrlKey && (roomy.matches || !ev.touches || ev.touches.length > 1));
  const zoomer = d3zoom<SVGSVGElement, unknown>().filter(forMap).scaleExtent([0.1, 3]).on('zoom', (ev) => { view = ev.transform; paint(); });
  svg.call(zoomer).on('dblclick.zoom', null);

  function fit() {
    const inView = dots.filter((d) => (hot.size ? hot.has(d.n.key) : shown(d.n)));
    const W = el.clientWidth, H = el.clientHeight;
    if (!inView.length || !W || !H) return;
    const xs = inView.map((d) => d.x), ys = inView.map((d) => d.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min(1.5, room()[0] / (x1 - x0 || 1), room()[1] / (y1 - y0 || 1));
    const to = zoomIdentity.translate(W / 2 - (k * (x0 + x1)) / 2, (H - Math.min(60, H * 0.2)) / 2 - (k * (y0 + y1)) / 2).scale(k);
    if (first || still.matches) svg.call(zoomer.transform, to);
    else svg.transition().duration(600).call(zoomer.transform, to);
    first = false;
  }
  const resize = new ResizeObserver(() => { first = true; fit(); paint(); });
  resize.observe(el);

  return {
    show(graph: Graph, nodes: Set<string>, lit: Set<string>, chosen = '', grow = false, route: string[] = []) { focus = chosen; place(graph, grow, route); hot = nodes; hotEdges = lit; paint(); fit(); },
    setShowAll(all: boolean) { showAll = all; paint(); if (!hot.size) fit(); },
  };
}
