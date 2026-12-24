export function createDebug() {
  const el = document.body.appendChild(document.createElement('pre'));
  el.className = 'debug';
  let frames = 0, since = performance.now(), fps = 0;
  return (state, stats) => {
    frames++;
    const now = performance.now();
    if (now - since > 500) {
      fps = Math.round((frames * 1000) / (now - since));
      frames = 0;
      since = now;
    }
    const c = state.cam;
    el.textContent = `p ${state.p.toFixed(4)}  ch ${state.chapter + 1}\ncam ${c.x.toFixed(0)} ${c.y.toFixed(0)} ×${c.zoom.toFixed(2)}\n${fps} fps  ${stats.draws} draws  ${(stats.pixels / 1e6).toFixed(2)} MP`;
  };
}
