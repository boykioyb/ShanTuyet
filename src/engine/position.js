// The page owns its scroll position: engines restore it at different moments (WebKit only after
// the first script has read it). Progress, not pixels, is kept for each history entry: a reload
// or back / forward finds it again, a new navigation is a new entry and finds nothing.
const KEY = 'shanvi:p:';

export function createPosition(stage) {
  const range = () => stage.offsetHeight - innerHeight;
  const read = () => Math.min(1, Math.max(0, (scrollY - stage.offsetTop) / range()));
  const adopt = () => {
    history.scrollRestoration = 'manual';
    if (!history.state?.entry) history.replaceState({ ...history.state, entry: `${Date.now()}-${Math.random()}` }, '');
    return history.state.entry;
  };
  let id = adopt();
  // as of the last scroll event: a fragment jump moves the page before `popstate`, its event comes after
  let last = read();
  addEventListener('scroll', () => (last = read()), { passive: true });
  // storage can be refused (privacy settings): the page then simply starts at the top
  const save = (p) => {
    try {
      sessionStorage.setItem(KEY + id, p);
    } catch {}
  };
  const saved = () => {
    try {
      const p = sessionStorage.getItem(KEY + id);
      return p === null ? null : Number(p);
    } catch {
      return null;
    }
  };
  addEventListener('pagehide', () => save(read()));
  document.addEventListener('visibilitychange', () => document.hidden && save(read()));

  return {
    saved,
    y: (p) => stage.offsetTop + p * range(),
    // the history entry changed inside this document: keep the old one's place, adopt the new one
    change() {
      save(last);
      id = adopt();
    },
  };
}
