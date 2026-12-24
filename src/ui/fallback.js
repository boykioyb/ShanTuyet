// Without WebGL2: still posters cross-fading per chapter (flat paper until they exist).
export function createPosters(box) {
  const imgs = [...box.querySelectorAll('img')];
  imgs.forEach((img) => {
    img.addEventListener('error', () => img.remove());
    img.src = img.dataset.src;
  });
  let current = -1;
  return (chapter) => {
    if (chapter === current) return;
    current = chapter;
    imgs.forEach((img, i) => img.classList.toggle('on', i === chapter));
  };
}
