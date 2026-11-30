/**
 * An agent's desk view (what it works on: a file, a command and its output, a
 * page, or its terminal log) drawn once into an offscreen canvas, which the
 * renderer scales onto the monitor at the agent's desk. Cached per view object:
 * a new view from the server is a new object, so it redraws only then.
 */

import {
  DESK_VIEW_CANVAS_H,
  DESK_VIEW_CANVAS_W,
  DESK_VIEW_COLORS,
  DESK_VIEW_FONT,
  DESK_VIEW_LINE_H,
  DESK_VIEW_TITLE_H,
} from '../../constants.js';
import type { DeskView } from '../types.js';

const cache = new WeakMap<DeskView, HTMLCanvasElement>();

export function deskViewCanvas(view: DeskView): HTMLCanvasElement {
  const hit = cache.get(view);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = DESK_VIEW_CANVAS_W;
  canvas.height = DESK_VIEW_CANVAS_H;
  const c = canvas.getContext('2d');
  if (c) draw(c, view);
  cache.set(view, canvas);
  return canvas;
}

function draw(c: CanvasRenderingContext2D, view: DeskView): void {
  const pal = DESK_VIEW_COLORS[view.kind];
  const W = DESK_VIEW_CANVAS_W;
  const H = DESK_VIEW_CANVAS_H;
  c.fillStyle = pal.bg;
  c.fillRect(0, 0, W, H);
  // Title bar: the file / command / page / "Terminal".
  c.fillStyle = pal.titleBg;
  c.fillRect(0, 0, W, DESK_VIEW_TITLE_H);
  c.font = `bold ${DESK_VIEW_LINE_H - 3}px ${DESK_VIEW_FONT}`;
  c.textBaseline = 'middle';
  c.fillStyle = pal.title;
  const title = view.kind === 'command' ? `$ ${view.title}` : view.title;
  c.fillText(title, 8, DESK_VIEW_TITLE_H / 2, W - 16);

  c.font = `${DESK_VIEW_LINE_H - 3}px ${DESK_VIEW_FONT}`;
  const rows = Math.floor((H - DESK_VIEW_TITLE_H - 6) / DESK_VIEW_LINE_H);
  // A command and the terminal read from the bottom; a file and a page from the top.
  const fromEnd = view.kind === 'command' || view.kind === 'terminal';
  const lines = fromEnd ? view.lines.slice(-rows) : view.lines.slice(0, rows);
  const gutter = view.kind === 'file' ? 28 : 8;
  lines.forEach((line, i) => {
    const y = DESK_VIEW_TITLE_H + 4 + i * DESK_VIEW_LINE_H + DESK_VIEW_LINE_H / 2;
    if (view.kind === 'file') {
      c.fillStyle = pal.dim;
      c.fillText(String(i + 1).padStart(3), 2, y);
    }
    c.fillStyle = lineColor(view, line, pal);
    c.fillText(line, gutter, y, W - gutter - 4);
  });
}

function lineColor(
  view: DeskView,
  line: string,
  pal: (typeof DESK_VIEW_COLORS)[DeskView['kind']],
): string {
  if (view.kind !== 'terminal') return pal.text;
  if (line.startsWith('>')) return pal.accent; // the user's prompt
  if (line.startsWith('● ') && /^● \w+\(/.test(line)) return pal.title; // a tool call
  if (line.trimStart().startsWith('⎿') || line.trimStart().startsWith('…')) return pal.dim;
  return pal.text;
}
