import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import type { Edge, Graph, Node } from './graph.ts';

interface Dot extends SimulationNodeDatum { n: Node; r: number; x: number; y: number; sx: number; sy: number; label: string }
type Box = [number, number, number, number, string];
const RADIUS = { record: 24, band: 13, act: 13, person: 7 };
const RANK = { band: 1, record: 2, act: 2, person: 3 };

export function createMap(el: SVGSVGElement, graph: Graph, onOpen: (n: Node) => void) {
  let hot = new Set<string>(), hotEdges = new Set<string>(), showAll = false, first = true, queued = 0;
  const wide = el.clientWidth > el.clientHeight;
  const dots = graph.nodes.map((n): Dot => ({ n, r: RADIUS[n.type], x: 0, y: 0, sx: 0, sy: 0, label: n.name.length > 28 ? `${n.name.slice(0, 26).trim()}…` : n.name }));
  // Without this, d3 would start every dot at 0,0 instead of spreading them out.
  for (const d of dots) { delete (d as Partial<Dot>).x; delete (d as Partial<Dot>).y; }
  const dotOf = new Map(dots.map((d) => [d.n.key, d]));
  forceSimulation(dots)
    .force('link', forceLink(graph.edges.map((e) => ({ source: dotOf.get(e.artist.key)!, target: dotOf.get(e.to.key)! }))).distance(75).strength(0.35))
    .force('charge', forceManyBody<Dot>().strength((d) => (d.n.minor ? -60 : -420)))
    .force('x', forceX().strength(wide ? 0.05 : 0.1)).force('y', forceY().strength(wide ? 0.14 : 0.06))
    .force('collide', forceCollide<Dot>((d) => (d.n.minor ? d.r + 3 : d.r * 1.4 + 14)))
    .stop().tick(300);

  const svg = select(el);
  svg.selectAll('*').remove();
  const lines = svg.append('g').selectAll<SVGLineElement, Edge>('line').data(graph.edges).join('line');
  const groups = svg.append('g').selectAll<SVGGElement, Dot>('g').data(dots).join('g').on('click', (_ev, d) => onOpen(d.n));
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
      sym.append('text').attr('class', 'yr').attr('dy', 3).text(d.n.year ?? '');
    } else circle(d.r, d.n.type === 'person' ? '#ffb7a8' : '#fff');
    circle(d.r + 4, 'none').attr('class', 'ring');
    g.append('text').attr('class', 'lab').text(d.label);
  });
  const labels = groups.select<SVGTextElement>('.lab').nodes();

  let view = zoomIdentity;
  const shown = (n: Node) => showAll || !n.minor || hot.has(n.key);

  function draw() {
    queued = 0;
    const k = Math.max(0.16, Math.min(1.35, view.k)), W = el.clientWidth, boxes: Box[] = [];
    for (const d of dots) {
      d.sx = view.applyX(d.x); d.sy = view.applyY(d.y);
      // Faded dots don't take label space away from the highlighted ones.
      if (shown(d.n) && (!hot.size || hot.has(d.n.key))) boxes.push([d.sx - d.r * k, d.sy - d.r * k, d.sx + d.r * k, d.sy + d.r * k, d.n.key]);
    }
    const state = (on: boolean) => (on ? ' on' : hot.size ? ' dim' : '');
    lines.each(function (e) {
      const a = dotOf.get(e.artist.key)!, b = dotOf.get(e.to.key)!;
      this.setAttribute('x1', String(a.sx)); this.setAttribute('y1', String(a.sy));
      this.setAttribute('x2', String(b.sx)); this.setAttribute('y2', String(b.sy));
      this.setAttribute('class', `edge${!e.link ? ' member' : e.link.verified ? '' : ' unsure'}${state(hotEdges.has(e.key))}`);
      this.style.display = shown(e.artist) && shown(e.to) ? '' : 'none';
    });
    groups.attr('transform', (d) => `translate(${d.sx},${d.sy})`).attr('class', (d) => `node${state(hot.has(d.n.key))}`).style('display', (d) => (shown(d.n) ? null : 'none'));
    groups.select('.sym').attr('transform', `scale(${k})`);

    // Place the most important labels first, and only where they cover nothing. On the whole map, band names may cover dots.
    const free = (b: Box, key: string, overDots: boolean) => b[0] > 2 && b[2] < W - 2 && !boxes.some((o) => o[4] !== key && !(overDots && !o[4].endsWith('_')) && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const rank = (d: Dot) => (hot.has(d.n.key) ? 0 : 10) + RANK[d.n.type] - Math.min(d.n.links.length, 50) / 100;
    dots.map((d, i) => [d, labels[i]!] as const).sort((a, b) => rank(a[0]) - rank(b[0])).forEach(([d, text]) => {
      const w = d.label.length * 6.9, r = d.r * k + (hot.has(d.n.key) ? 5 : 0);
      let at: [number, number] | null = null;
      if (shown(d.n) && (!hot.size || hot.has(d.n.key))) {
        for (const [dx, dy] of [[0, r + 14], [0, -r - 5], [r + 6 + w / 2, 4], [-r - 6 - w / 2, 4]] as [number, number][]) {
          const box: Box = [d.sx + dx - w / 2, d.sy + dy - 12, d.sx + dx + w / 2, d.sy + dy + 4, `${d.n.key}_`];
          if (free(box, d.n.key, !hot.size && d.n.type === 'band')) { at = [dx, dy]; boxes.push(box); break; }
        }
      }
      if (!at && hot.has(d.n.key) && hot.size < 12) at = [0, r + 14]; // a short route always names every stop
      text.style.display = at ? '' : 'none';
      if (at) { text.setAttribute('x', String(at[0])); text.setAttribute('y', String(at[1])); }
    });
  }
  const paint = () => { if (!queued) queued = requestAnimationFrame(draw); };
  const zoomer = d3zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 3]).on('zoom', (ev) => { view = ev.transform; paint(); });
  svg.call(zoomer).on('dblclick.zoom', null);

  function fit() {
    const inView = dots.filter((d) => (hot.size ? hot.has(d.n.key) : shown(d.n)));
    const W = el.clientWidth, H = el.clientHeight;
    if (!inView.length || !W || !H) return;
    // Room for names and the buttons, less of it when the map is short.
    const xs = inView.map((d) => d.x), ys = inView.map((d) => d.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min(1.5, (W - 2 * Math.min(70, W * 0.17)) / (x1 - x0 || 1), (H - Math.min(160, H * 0.4)) / (y1 - y0 || 1));
    const to = zoomIdentity.translate(W / 2 - (k * (x0 + x1)) / 2, (H - Math.min(60, H * 0.2)) / 2 - (k * (y0 + y1)) / 2).scale(k);
    if (first || matchMedia('(prefers-reduced-motion:reduce)').matches) svg.call(zoomer.transform, to);
    else svg.transition().duration(600).call(zoomer.transform, to);
    first = false;
  }
  const resize = new ResizeObserver(() => { first = true; fit(); paint(); });
  resize.observe(el);

  return {
    highlight(nodes: Set<string>, edges: Set<string>) { hot = nodes; hotEdges = edges; paint(); fit(); },
    setShowAll(all: boolean) { showAll = all; paint(); if (!hot.size) fit(); },
  };
}
