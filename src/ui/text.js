// Chapter text, ending lockup, colophon and cue. Writes only what changed.
import world from '../../shared/world.json';
import { clamp01 } from '../story/story.js';

const PAPER = [1, 3, 5].map((i) => parseInt(world.palette.paper.slice(i, i + 2), 16));

export function createText(root, { reduced }) {
  const chapters = [...root.querySelectorAll('.ch')].map((el) => ({
    el,
    lines: [...el.querySelectorAll('[data-line]')].map((n) => ({ n, i: +n.dataset.line })),
    last: -1,
  }));
  const ending = { el: root.querySelector('.ending'), last: -1 };
  const cue = { el: root.querySelector('.cue'), last: -1 };
  const masthead = document.querySelector('.masthead');
  const copy = root.querySelector('.copy');
  const colophon = { el: document.querySelector('.foot'), last: -1 };
  let ended = -1;

  function show(item, v, apply) {
    v = Math.round(clamp01(v) * 500) / 500;
    if (v === item.last) return;
    item.last = v;
    item.el.style.visibility = v > 0 ? 'visible' : 'hidden';
    item.el.style.setProperty('--v', v);
    apply?.(v);
  }

  const line = (node, v) => {
    node.style.opacity = v;
    node.style.transform = reduced || v === 1 ? '' : `translate3d(0, ${((1 - v) * 10).toFixed(2)}px, 0)`;
    node.style.filter = reduced || v === 1 ? '' : `blur(${((1 - v) * 4).toFixed(2)}px)`;
  };

  let veil = '';

  return {
    update(state, { intro = 1, cueIn = 1 } = {}) {
      // the veil behind the words follows the light on the paper
      const tint = `rgb(${PAPER.map((v, k) => Math.min(255, Math.round(v * state.light[k]))).join(' ')})`;
      if (tint !== veil) document.documentElement.style.setProperty('--veil', (veil = tint));
      chapters.forEach((c, i) => {
        const v = state.text[i] * (i === 0 ? intro : 1);
        show(c, v, (x) => c.lines.forEach((l) => line(l.n, clamp01((x - l.i * 0.15) / 0.7))));
      });
      show(ending, state.end, (x) => {
        line(ending.el, x);
        // the two strokes are painted each time the ending arrives anew (CSS)
        if (x === 0) ending.el.classList.add('unpainted');
        else if (x > 0.35) ending.el.classList.remove('unpainted');
      });
      if (state.end !== ended) {
        ended = state.end;
        // the lockup says the name: the corner logo and links step back
        const v = 1 - clamp01(ended * 1.6);
        masthead.style.opacity = v;
        copy.style.setProperty('--head', v); // the mist behind it goes too
        masthead.style.visibility = v > 0 ? '' : 'hidden';
      }
      show(colophon, state.end, (x) => (colophon.el.style.opacity = x));
      show(cue, cueIn * (1 - clamp01(state.p / 0.008)), (x) => (cue.el.style.opacity = x));
    },
  };
}
