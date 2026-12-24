// A block's ink soaks in the first time it enters the viewport, and stays.
const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      seen.unobserve(e.target);
    }
  },
  { rootMargin: '0px 0px -4% 0px' },
);
for (const el of document.querySelectorAll('[data-reveal]')) seen.observe(el);
