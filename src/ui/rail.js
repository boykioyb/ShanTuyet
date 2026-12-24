// Seven ticks that travel to each chapter's resting point.
export function createRail(nav, holds, go) {
  const list = nav.querySelector('ol');
  const titles = [...document.querySelectorAll('.ch-title')].map((h) => h.textContent);
  const buttons = holds.map((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const label = document.createElement('span');
    label.textContent = titles[i];
    b.append(label);
    b.setAttribute('aria-label', `Chương ${i + 1}: ${titles[i]}`);
    b.addEventListener('click', () => go(p));
    li.append(b);
    list.append(li);
    return b;
  });
  let current = -1;
  return {
    update(p, chapter) {
      nav.style.setProperty('--p', p.toFixed(4));
      if (chapter === current) return;
      buttons[current]?.removeAttribute('aria-current');
      buttons[chapter].setAttribute('aria-current', 'step');
      current = chapter;
    },
  };
}
