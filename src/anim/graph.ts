import { gsap } from '../lib/gsap';
import { qs, qsa } from '../lib/dom';

/**
 * The traceability graph: every node can be dragged (mouse, touch or arrow keys) and the connections follow.
 * Two layouts: a wide one, and a vertical one that fits phones without any sideways scrolling.
 */

type Id = 'slack' | 'gh' | 'rule' | 'old' | 'comp';
interface Size { w: number; h: number }
interface Pos { x: number; y: number }
interface Layout { vb: Size; pos: Record<Id, Pos>; w: Partial<Record<Id, number>> }

const H: Record<Id, number> = { slack: 44, gh: 44, rule: 102, old: 62, comp: 52 };

const LAYOUTS: Record<'wide' | 'narrow', Layout> = {
  wide: {
    vb: { w: 620, h: 310 },
    pos: { slack: { x: 10, y: 50 }, gh: { x: 10, y: 220 }, rule: { x: 236, y: 116 }, old: { x: 458, y: 28 }, comp: { x: 470, y: 236 } },
    w: { slack: 170, gh: 170, rule: 198, old: 156, comp: 140 },
  },
  narrow: {
    vb: { w: 340, h: 330 },
    pos: { slack: { x: 0, y: 6 }, gh: { x: 180, y: 6 }, rule: { x: 71, y: 104 }, old: { x: 0, y: 262 }, comp: { x: 190, y: 268 } },
    w: { slack: 160, gh: 160, rule: 198, old: 156, comp: 150 },
  },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function initGraph(root: HTMLElement): { refit(): void } {
  const wrap = qs('[data-graph-wrap]', root);
  const svg = qs<SVGSVGElement>('[data-graph]', wrap);
  const resetBtn = qs<HTMLButtonElement>('[data-graph-reset]', wrap);

  const ids: Id[] = ['slack', 'gh', 'rule', 'old', 'comp'];
  const nodes = {} as Record<Id, { g: SVGGElement; rect: SVGRectElement; off: Pos }>;
  ids.forEach((id) => {
    const g = qs<SVGGElement>(`[data-gn="${id}"]`, svg);
    nodes[id] = { g, rect: qs<SVGRectElement>('rect', g), off: { x: 0, y: 0 } };
  });
  const stateText = qs<SVGTextElement>('[data-state]', svg);

  const edges = qsa<SVGPathElement>('[data-key]', svg).map((path) => ({
    path,
    from: path.dataset.from as Id,
    to: path.dataset.to as Id,
    label: svg.querySelector<SVGTextElement>(`[data-for="${path.dataset.key}"]`),
  }));

  let mode: 'wide' | 'narrow' = 'wide';
  let layout = LAYOUTS.wide;

  const width = (id: Id) => layout.w[id] ?? 150;
  const pos = (id: Id): Pos => ({ x: layout.pos[id].x + nodes[id].off.x, y: layout.pos[id].y + nodes[id].off.y });

  /** Where a connection starts and ends, and the control points of its curve. */
  const route = (a: Id, b: Id) => {
    const pa = pos(a), pb = pos(b);
    const ca = { x: pa.x + width(a) / 2, y: pa.y + H[a] / 2 };
    const cb = { x: pb.x + width(b) / 2, y: pb.y + H[b] / 2 };
    const dx = cb.x - ca.x, dy = cb.y - ca.y;
    let p0: Pos, p3: Pos, c1: Pos, c2: Pos;
    if (Math.abs(dx) >= Math.abs(dy) * 0.8) {
      const s = dx >= 0 ? 1 : -1;
      p0 = { x: s > 0 ? pa.x + width(a) : pa.x, y: ca.y };
      p3 = { x: s > 0 ? pb.x : pb.x + width(b), y: cb.y };
      const k = clamp(Math.abs(p3.x - p0.x) / 2, 24, 120);
      c1 = { x: p0.x + s * k, y: p0.y };
      c2 = { x: p3.x - s * k, y: p3.y };
    } else {
      const s = dy >= 0 ? 1 : -1;
      p0 = { x: ca.x, y: s > 0 ? pa.y + H[a] : pa.y };
      p3 = { x: cb.x, y: s > 0 ? pb.y : pb.y + H[b] };
      const k = clamp(Math.abs(p3.y - p0.y) / 2, 24, 90);
      c1 = { x: p0.x, y: p0.y + s * k };
      c2 = { x: p3.x, y: p3.y - s * k };
    }
    return {
      d: `M${p0.x} ${p0.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p3.x} ${p3.y}`,
      mid: { x: (p0.x + 3 * c1.x + 3 * c2.x + p3.x) / 8, y: (p0.y + 3 * c1.y + 3 * c2.y + p3.y) / 8 },
    };
  };

  const dirty = () => ids.some((id) => nodes[id].off.x !== 0 || nodes[id].off.y !== 0);

  const draw = () => {
    ids.forEach((id) => {
      const p = pos(id);
      nodes[id].g.setAttribute('transform', `translate(${p.x} ${p.y})`);
    });
    edges.forEach((e) => {
      const r = route(e.from, e.to);
      e.path.setAttribute('d', r.d);
      if (e.label) {
        e.label.setAttribute('x', String(r.mid.x));
        e.label.setAttribute('y', String(r.mid.y - 7));
      }
    });
    resetBtn.hidden = !dirty();
  };

  const useLayout = (next: 'wide' | 'narrow') => {
    mode = next;
    layout = LAYOUTS[next];
    svg.setAttribute('viewBox', `0 0 ${layout.vb.w} ${layout.vb.h}`);
    ids.forEach((id) => {
      nodes[id].off = { x: 0, y: 0 };
      nodes[id].rect.setAttribute('width', String(width(id)));
    });
    // The rule card keeps its state label on its right edge.
    stateText.setAttribute('x', String(width('rule') - 16));
    draw();
  };

  /** Wide when it can be read at a comfortable size, vertical otherwise. */
  const refit = () => {
    const panel = wrap.closest<HTMLElement>('.panel');
    const w = wrap.clientWidth;
    if (!w) return;
    const pinned = panel ? getComputedStyle(panel).position === 'absolute' : false;
    const maxH = pinned && panel ? panel.clientHeight - 56 - 40 : Infinity;
    const wideScale = Math.min(w / LAYOUTS.wide.vb.w, maxH / LAYOUTS.wide.vb.h);
    const next = wideScale < 0.78 ? 'narrow' : 'wide';
    if (next !== mode) useLayout(next);
  };

  // ── dragging ──
  const toSvg = (clientX: number, clientY: number): Pos => {
    const m = svg.getScreenCTM();
    if (!m) return { x: clientX, y: clientY };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const moveTo = (id: Id, x: number, y: number) => {
    const maxX = layout.vb.w - width(id);
    const maxY = layout.vb.h - H[id];
    nodes[id].off = { x: clamp(x, 0, maxX) - layout.pos[id].x, y: clamp(y, 0, maxY) - layout.pos[id].y };
    draw();
  };

  ids.forEach((id) => {
    const g = nodes[id].g;
    let grab: { dx: number; dy: number } | null = null;

    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const p = toSvg(e.clientX, e.clientY);
      const at = pos(id);
      grab = { dx: p.x - at.x, dy: p.y - at.y };
      g.setPointerCapture(e.pointerId);
      g.classList.add('is-drag');
      g.parentNode?.appendChild(g); // bring to front
      e.preventDefault();
    });
    g.addEventListener('pointermove', (e) => {
      if (!grab) return;
      const p = toSvg(e.clientX, e.clientY);
      moveTo(id, p.x - grab.dx, p.y - grab.dy);
    });
    const end = (e: PointerEvent) => {
      if (!grab) return;
      grab = null;
      g.classList.remove('is-drag');
      if (g.hasPointerCapture(e.pointerId)) g.releasePointerCapture(e.pointerId);
    };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);

    g.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 36 : 12;
      const d: Record<string, Pos> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
      const v = d[e.key];
      if (!v) return;
      e.preventDefault();
      const at = pos(id);
      moveTo(id, at.x + v.x, at.y + v.y);
    });
  });

  resetBtn.addEventListener('click', () => {
    const offs = ids.map((id) => nodes[id].off);
    gsap.to(offs, { x: 0, y: 0, duration: 0.5, ease: 'power3.out', onUpdate: draw, onComplete: draw });
  });

  new ResizeObserver(refit).observe(wrap);
  useLayout('wide');
  refit();

  return { refit };
}
